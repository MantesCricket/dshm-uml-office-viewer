import { createHash } from 'node:crypto'
import { lstat, mkdtemp, open, readFile, realpath, rmdir, unlink } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

const ROOT = '/storage/Users/currentUser/DSH-Documents'
const engines = {
  'fast.py':'fe3e6a6e01e51dc3c6eaae6bdba36376a203a79ea826ea97318e4c7974df1649',
  'office.py':'e3fb26baf4378f8fcc458ee71f06b16a4d1e1b1bf89edab7134cdd954b46f421'
}
const quote=s=>"'"+s.replaceAll("'", "'\\''")+"'"
const check=(ok,message)=>{if(!ok)throw Error(message)}
const within=(dir,file)=>!!dir && (file===dir || file.startsWith(dir+'/'))
async function local(path,folder=false) {
  check(path.startsWith(ROOT+'/') && path===resolve(path) && !/[\x00-\x1f\\]/.test(path),'仅限 DSH-Documents 内的本机文件。')
  check(await realpath(path)===join(await realpath(ROOT),relative(ROOT,path)),'不支持符号链接。')
  const info=await lstat(path)
  check(folder?info.isDirectory():info.isFile(),'文件类型不匹配。')
  return info
}
async function release(temp,out,pdf) {
  if(dirname(temp)!==ROOT || !/^\.uml-pdf-15cfb922-\w{6}$/.test(basename(temp)))return
  try {
    await local(temp,true)
    try {
      await local(out,true)
      try { await local(pdf); await unlink(pdf) } catch(e) { if(e.code!=='ENOENT')throw e }
      await rmdir(out)
    } catch(e) { if(e.code!=='ENOENT')throw e }
    await rmdir(temp)
  } catch { /* Do not remove unexpected content. */ }
}
async function convert(ctx,sessionId,source,signal) {
  signal.throwIfAborted()
  const scope=await ctx.workspaceFiles.scopeOf(sessionId)
  const agent=ctx.agents.get(sessionId),session=agent?.session
  check(scope && session && !ctx.workingDirectory.host(session),'需要可用的本机会话。')
  const shell=ctx.get('agentPresets')?.serviceFor(agent,'shell') ?? ctx.get('shell')
  check(shell,'UML Shell 不可用。')
  const sandboxPolicy=ctx.sandboxPolicy.resolve({session})
  check(sandboxPolicy.mode==='danger-full-access' || (sandboxPolicy.mode==='workspace-write' &&
    [sandboxPolicy.workspaceRoot,...(sandboxPolicy.additionalWritableRoots||[])].some(dir=>within(dir,ROOT))), '请在获授权的 DSH-Documents 工作区预览。')
  const file=await ctx.workspaceFiles.readBytes(scope,source,{range:{offset:0,length:1}},signal)
  check(file.absolutePath===source && file.version,'文档来源不匹配。')
  check((await local(source)).size<=32*1024**2,'文档超过 32 MiB。')
  for(const [name,digest] of Object.entries(engines)) {
    const script=join(ROOT,'uml-office',name)
    await local(script)
    check(createHash('sha256').update(await readFile(script)).digest('hex')===digest,'UML Office 脚本版本不匹配。')
  }
  signal.throwIfAborted()
  const temp=await mkdtemp(ROOT+'/.uml-pdf-15cfb922-')
  const out=join(temp,'result'),pdf=join(out,basename(source,extname(source))+'.pdf')
  try {
    const command=`test "$(pwd -P)" = ${quote(ROOT)} || { echo 'UML 工作区不匹配。' >&2; exit 1; }; python3 uml-office/fast.py pdf ${quote('./'+relative(ROOT,source))} -o ${quote(relative(ROOT,out))}`
    const spec=shell.resolve({command,workdir:ROOT,sandboxPolicy,signal,timeoutMs:240000,onExpiry:'kill',stdoutMaxBytes:65536})
    check(spec.workdir===ROOT,'UML 工作目录不匹配。')
    const run=await shell.execute(spec)
    const result=await run.result()
    signal.throwIfAborted()
    check(!result.aborted && !result.timedOut,'转换已中止或超时。')
    check(result.exitCode===0 && result.stdout.text.split(/\r?\n/).some(line=>line.trim()==='OK: '+out),
      (result.stderr?.text || result.stdout.text || '转换未完成。').trim().slice(-320))
    const current=await ctx.workspaceFiles.stat(scope,source,signal)
    check(current.version===file.version && current.absolutePath===source,'文档已变化，请重新读取。')
    await local(pdf)
    const handle=await open(pdf,'r')
    try {
      const {size}=await handle.stat()
      check(size>8 && size<=32*1024**2,'PDF 为空或超过 32 MiB。')
      const data=await handle.readFile({signal})
      check(data.length===size && data.toString('ascii',0,5)==='%PDF-' && data.subarray(-1024).includes('%%EOF'),'转换生成的 PDF 不完整。')
      return {data,version:file.version}
    } finally {await handle.close()}
  } finally {await release(temp,out,pdf)}
}
export const inject=['webServer','agents','workingDirectory','sandboxPolicy','workspaceFiles']
export function apply(ctx) {
  ctx.effect(()=>{
    let tail=Promise.resolve()
    const jobs=new Set()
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
        check(typeof source==='string' && source.startsWith(ROOT+'/') && source===resolve(source) && /\.(pptx|docx)$/i.test(source),'仅支持工作区内的 DOCX、PPTX。')
        check(jobs.size<6,'预览任务较多，请稍后重试。')
        jobs.add(ctl)
        const job=tail.then(()=>convert(ctx,sessionId,source,ctl.signal))
        tail=job.then(()=>{},()=>{})
        const {data,version}=await job
        if(ctl.signal.aborted || res.destroyed)return
        res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Length':data.length,'X-UML-Version':encodeURIComponent(version)})
        res.end(data)
      } catch(e){fail(400,String(e.message||e).slice(-360))}
      finally{jobs.delete(ctl)}
    }})
    return async()=>{unregister();for(const ctl of jobs)ctl.abort();await tail}
  })
}
