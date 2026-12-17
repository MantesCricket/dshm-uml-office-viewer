import { createHash } from 'node:crypto'
import { lstat, mkdtemp, open, readFile, realpath, rmdir, unlink } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { createPreviewCache } from './cache.js'
import { appCacheRoot, createDiskCache } from './disk.js'
import { roots, documentRoot, canUseRoot, warmRoot } from './roots.js'

const engines = {
  'fast.py':'fe3e6a6e01e51dc3c6eaae6bdba36376a203a79ea826ea97318e4c7974df1649',
  'office.py':'e3fb26baf4378f8fcc458ee71f06b16a4d1e1b1bf89edab7134cdd954b46f421'
}
// Only send the packaged runner to the guest. Never source it from the shared workspace.
const runnerUrl = new URL('./runner.py', import.meta.url)
const quote=s=>"'"+s.replaceAll("'", "'\\''")+"'"
const check=(ok,message)=>{if(!ok)throw Error(message)}
async function local(root,path,folder=false) {
  check(roots.includes(root) && path.startsWith(root+'/') && path===resolve(path) && !/[\x00-\x1f\\]/.test(path),'仅限 DSH 或 DSH-Documents 内的本机文件。')
  check(await realpath(root)===root && await realpath(path)===path,'不支持符号链接。')
  const info=await lstat(path)
  check(folder?info.isDirectory():info.isFile(),'文件类型不匹配。')
  return info
}
async function release(root,temp,out,pdf) {
  if(dirname(temp)!==root || dirname(out)!==temp || dirname(pdf)!==out || !/^\.uml-pdf-15cfb922-\w{6}$/.test(basename(temp)))return
  try {
    await local(root,temp,true)
    try {
      await local(root,out,true)
      try { await local(root,pdf); await unlink(pdf) } catch(e) { if(e.code!=='ENOENT')throw e }
      await rmdir(out)
    } catch(e) { if(e.code!=='ENOENT')throw e }
    await rmdir(temp)
  } catch { /* Do not remove unexpected content. */ }
}
// Match by content as well as version: editors can preserve size and mtime.
async function digestSource(source,size,signal) {
  const handle=await open(source,'r')
  try {
    const hash=createHash('sha256')
    const chunk=Buffer.allocUnsafe(Math.min(size,256*1024))
    let offset=0
    while(offset<size) {
      signal.throwIfAborted()
      const {bytesRead}=await handle.read(chunk,0,Math.min(size-offset,chunk.length),offset)
      check(bytesRead>0,'文档已变化，请重新读取。')
      hash.update(chunk.subarray(0,bytesRead))
      offset+=bytesRead
    }
    check((await handle.stat()).size===size,'文档已变化，请重新读取。')
    return hash.digest('hex')
  } finally {await handle.close()}
}

// Check the requesting session before every lookup, including cache hits.
async function authorize(ctx,sessionId,source,signal) {
  signal.throwIfAborted()
  const root=documentRoot(source)
  check(root,'仅支持 DSH 或 DSH-Documents 中的 DOCX、PPTX。')
  const scope=await ctx.workspaceFiles.scopeOf(sessionId)
  const agent=ctx.agents.get(sessionId),session=agent?.session
  check(scope && session && !ctx.workingDirectory.host(session),'需要可用的本机会话。')
  const sandboxPolicy=ctx.sandboxPolicy.resolve({session})
  check(canUseRoot(sandboxPolicy,root),'请在已获授权的文档工作区预览。')
  const {size}=await local(root,source)
  check(size>0 && size<=32*1024**2,'文档为空或超过 32 MiB。')
  const file=await ctx.workspaceFiles.readBytes(scope,source,{range:{offset:0,length:1}},signal)
  check(file.absolutePath===source && file.version,'文档来源不匹配。')
  const hash=await digestSource(source,size,signal)
  const current=await ctx.workspaceFiles.stat(scope,source,signal)
  check(current.version===file.version && current.absolutePath===source,'文档已变化，请重新读取。')
  return {agent,root,sandboxPolicy,version:file.version,fingerprint:JSON.stringify([file.version,hash])}
}

async function convert(ctx,sessionId,source,fingerprint,signal) {
  // A queued job may outlive the session's permissions or the file revision.
  const {agent,root,sandboxPolicy,fingerprint:before}=await authorize(ctx,sessionId,source,signal)
  check(before===fingerprint,'文档已变化，请重新读取。')
  const shell=ctx.get('agentPresets')?.serviceFor(agent,'shell') ?? ctx.get('shell')
  check(shell,'UML Shell 不可用。')
  for(const [name,digest] of Object.entries(engines)) {
    const script=join(root,'uml-office',name)
    try { await local(root,script) } catch(e) {
      if(e.code==='ENOENT')throw Error(`${basename(root)} 缺少 UML Office 引擎，未切换工作区。`)
      throw e
    }
    check(createHash('sha256').update(await readFile(script)).digest('hex')===digest,'UML Office 脚本版本不匹配。')
  }
  signal.throwIfAborted()
  const temp=await mkdtemp(root+'/.uml-pdf-15cfb922-')
  const out=join(temp,'result'),pdf=join(out,basename(source,extname(source))+'.pdf')
  try {
    const runner=await readFile(runnerUrl,'utf8')
    const command=`test "$(pwd -P)" = ${quote(root)} || { echo 'UML 工作区不匹配。' >&2; exit 1; }; python3 -IB -c ${quote(runner)} ${quote(JSON.stringify(engines))} pdf ${quote('./'+relative(root,source))} -o ${quote(relative(root,out))}`
    const spec=shell.resolve({command,workdir:root,sandboxPolicy,signal,timeoutMs:240000,onExpiry:'kill',stdoutMaxBytes:65536})
    check(spec.workdir===root,'UML 工作目录不匹配。')
    const run=await shell.execute(spec)
    const result=await run.result()
    signal.throwIfAborted()
    check(!result.aborted && !result.timedOut,'转换已中止或超时。')
    check(result.exitCode===0 && result.stdout.text.split(/\r?\n/).some(line=>line.trim()==='OK: '+out),
      (result.stderr?.text || result.stdout.text || '转换未完成。').trim().slice(-320))
    await local(root,pdf)
    const handle=await open(pdf,'r')
    try {
      const {size}=await handle.stat()
      check(size>8 && size<=32*1024**2,'PDF 为空或超过 32 MiB。')
      const data=await handle.readFile({signal})
      check(data.length===size && data.toString('ascii',0,5)==='%PDF-' && data.subarray(-1024).includes('%%EOF'),'转换生成的 PDF 不完整。')
      const after=await authorize(ctx,sessionId,source,signal)
      check(after.fingerprint===fingerprint,'文档已变化，请重新读取。')
      return data
    } finally {await handle.close()}
  } finally {await release(root,temp,out,pdf)}
}
export const inject=['webServer','agents','workingDirectory','sandboxPolicy','workspaceFiles']
export function apply(ctx) {
  ctx.effect(()=>{
    const disk=createDiskCache(appCacheRoot(),JSON.stringify(['pdf-0.2.4',engines]))
    const cache=createPreviewCache({disk})
    const jobs=new Set()
    async function preview(sessionId,source,signal,background=false) {
      const {version,fingerprint}=await authorize(ctx,sessionId,source,signal)
      const key=JSON.stringify([sessionId,source])
      const result=await cache.get(key,fingerprint,signal,
        shared=>convert(ctx,sessionId,source,fingerprint,shared),background)
      if (!result) return
      if (result.status==='disk') {
        const scope=await ctx.workspaceFiles.scopeOf(sessionId)
        const current=await ctx.workspaceFiles.stat(scope,source,signal)
        check(current.version===version && current.absolutePath===source,'文档已变化，请重新读取。')
      }
      return {...result,version}
    }
    // Only successful, explicit local deliveries are candidates. Never scan a
    // folder or run a command at startup. Skip speculative work on busy hosts.
    let lastShell, warming
    const stopWarm=ctx.on('tools/result',(exec,result)=>{
      if (exec.name==='bash') {
        lastShell=undefined
        if (exec.agent && !exec.host && !result.isError && roots.includes(exec.arguments?.workdir))
          lastShell={id:exec.agent.id,root:exec.arguments.workdir,time:Date.now()}
        return
      }
      if (exec.name!=='present' || exec.host || result.isError || !exec.agent ||
          !Array.isArray(result.value?.files) || jobs.size || warming) return
      const {id,session}=exec.agent
      if (!session || ctx.workingDirectory.host(session)) return
      const root=warmRoot(id,lastShell,ctx.workingDirectory.get(session))
      if (!root) return
      const source=result.value.files.find(file=>documentRoot(file?.path)===root)?.path
      if (!source) return
      const ctl=new AbortController()
      warming=ctl
      const timer=setTimeout(()=>ctl.abort(),120_000)
      void local(root,source).then(info=>{
        // A delivery can also name an old document; don't eagerly parse it.
        if (jobs.size || ctl.signal.aborted || Math.abs(Date.now()-info.mtimeMs)>15*60_000) return
        return preview(id,source,ctl.signal,true)
      }).catch(()=>{}).finally(()=>{clearTimeout(timer);warming=undefined})
    })
    const unregister=ctx.webServer.register({kind:'exact',path:'/uml-office-15cfb922/pdf',auth:'required',async handler(req,res,peer){
      const fail=(status,error)=>{
        if(res.destroyed || res.writableEnded || res.headersSent)return
        res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
        res.end(JSON.stringify({error}))
      }
      if(peer?.principal?.kind!=='owner' || req.method!=='POST' || req.headers['x-uml-view']!=='2' || req.headers['content-type']!=='application/json' ||
        (req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)))return fail(403,'需要本机授权。')
      const ctl=new AbortController()
      res.once('close',()=>{if(!res.writableFinished)ctl.abort()})
      try {
        let body=''
        req.setEncoding('utf8')
        for await(const part of req){body+=part;check(body.length<=8192,'请求过长。')}
        const {sessionId,source}=JSON.parse(body)
        check(typeof sessionId==='string' && sessionId.length>0 && sessionId.length<160,'无效会话。')
        check(documentRoot(source),'仅支持 DSH 或 DSH-Documents 中的 DOCX、PPTX。')
        check(jobs.size<12,'预览任务较多，请稍后重试。')
        jobs.add(ctl)
        const {version,data,status}=await preview(sessionId,source,ctl.signal)
        if(ctl.signal.aborted || res.destroyed)return
        res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Length':data.length,'X-UML-Version':encodeURIComponent(version),'X-UML-Cache':status})
        res.end(data)
      } catch(e){fail(400,String(e.message||e).slice(-360))}
      finally{jobs.delete(ctl)}
    }})
    return async()=>{
      stopWarm();unregister();warming?.abort()
      for(const ctl of jobs)ctl.abort()
      await cache.dispose()
    }
  })
}
