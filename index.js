import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdtemp, open, readFile, readdir, realpath, rmdir, unlink } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'

const ROOT = '/storage/Users/currentUser/DSH-Documents'
const ROUTE = '/uml-office-15cfb922/preview'
const PAGE = /^page-(\d{1,6})\.png$/i
const engines = {
  'fast.py': 'fe3e6a6e01e51dc3c6eaae6bdba36376a203a79ea826ea97318e4c7974df1649',
  'office.py': 'e3fb26baf4378f8fcc458ee71f06b16a4d1e1b1bf89edab7134cdd954b46f421',
}
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
const check = (ok, message) => { if (!ok) throw new Error(message) }
const within = (base, file) => file === base || file.startsWith(base + '/')

// Reject traversal and symlinks, including links in intermediate path components.
async function local(path, directory = false) {
  check(typeof path === 'string' && path.length > 0 && !/[\x00-\x1f\\]/.test(path) && !path.split('/').includes('..'), '无效路径')
  const file = resolve(ROOT, path)
  check(file.startsWith(ROOT + '/'), '请使用已授权的 DSH-Documents 工作区内的文件。')
  const root = await realpath(ROOT)
  check(await realpath(file) === join(root, relative(ROOT, file)), '不支持链接路径')
  const info = await lstat(file)
  check(directory ? info.isDirectory() : info.isFile(), directory ? '请选择目录' : '需要常规文件')
  return file
}

async function pagesIn(path, generated) {
  const dir = await local(path, true)
  const names = (await readdir(dir)).filter(n => PAGE.test(n)).sort((a,b) => +a.match(PAGE)[1] - +b.match(PAGE)[1])
  check(names.length && names.length <= (generated ? 60 : 500), '目录中应有 1–500 张 page-001.png 形式的分页图。')
  const pages = []
  for (const name of names) {
    const number = +name.match(PAGE)[1]
    check(number > (pages.at(-1)?.number ?? 0) && (!generated || number === pages.length + 1), '分页图编号不完整或重复。')
    const file = await local(join(dir, name))
    const handle = await open(file, 'r')
    try {
      const header = Buffer.alloc(24)
      const { bytesRead } = await handle.read(header, 0, 24, 0)
      check(bytesRead === 24 && header.toString('hex', 0, 8) === '89504e470d0a1a0a' && header.toString('ascii', 12, 16) === 'IHDR', '不是有效的 PNG：' + name)
      const width = header.readUInt32BE(16), height = header.readUInt32BE(20)
      check(width && height && width * height <= 16000000 && (await handle.stat()).size <= 32 * 1024 ** 2, '分页图过大：' + name)
      pages.push({ file, number, width, height })
    } finally { await handle.close() }
  }
  return pages
}

// Only the freshly created private render directory can ever reach this function.
async function release(temp) {
  if (!temp || !/^\.uml-view-15cfb922-[a-zA-Z0-9]{6}$/.test(relative(ROOT, temp))) return
  try {
    await local(temp, true)
    const dir = join(temp, 'pages')
    try {
      await local(dir, true)
      for (const name of await readdir(dir)) {
        if (/^page-\d{3}\.png$/.test(name)) await unlink(await local(join(dir, name)))
      }
      await rmdir(dir)
    } catch (e) { if (e.code !== 'ENOENT') throw e }
    await rmdir(temp)
  } catch { /* Leave unexpected contents alone. */ }
}

// fast.py emits one PNG per visible worksheet, in workbook order. Only read
// names from workbook.xml, never expose workbook contents or evaluate cells.
const namesScript = `import json, sys, zipfile, xml.etree.ElementTree as ET
with zipfile.ZipFile(sys.argv[1]) as z:
    if z.getinfo('xl/workbook.xml').file_size > 2097152: raise ValueError('workbook.xml too large')
    sheets=ET.fromstring(z.read('xl/workbook.xml')).findall('.//{*}sheet')
    print('SHEETS:',json.dumps([s.get('name') for s in sheets if s.get('state','visible')=='visible']))`

async function render(ctx, sessionId, source, signal, job) {
  const agent = ctx.agents.get(sessionId)
  const session = agent?.session
  const shell = agent && (ctx.get('agentPresets')?.serviceFor(agent, 'shell') ?? ctx.get('shell'))
  check(session && shell, '当前会话无法调用 UML Shell。请在已授权的本机会话中重试。')
  check(!ctx.workingDirectory.host(session), '只支持本机工作区。')
  const sandboxPolicy = ctx.sandboxPolicy.resolve({ session })
  check(sandboxPolicy.mode === 'danger-full-access' || (sandboxPolicy.mode === 'workspace-write' &&
    [sandboxPolicy.workspaceRoot, ...(sandboxPolicy.additionalWritableRoots || [])].some(base => within(base, ROOT))), '当前会话无法写入预览缓存，请选择 DSH-Documents 工作区。')
  for (const [name, digest] of Object.entries(engines)) {
    const script = await local('uml-office/' + name)
    check(createHash('sha256').update(await readFile(script)).digest('hex') === digest, '已部署的 UML Office 脚本版本不匹配，未执行。')
  }
  signal.throwIfAborted()
  const temp = job.temp = await mkdtemp(ROOT + '/.uml-view-15cfb922-')
  const out = join(temp, 'pages')
  const input = quote('./' + relative(ROOT, source))
  const sheet = /\.xlsx$/i.test(source)
  // The phone may redirect an unmounted workdir to the current grant. Refuse
  // that case before running any workspace script, even one with the same name.
  const command = 'test "$(pwd -P)" = ' + quote(ROOT) + ' || { echo "UML 工作区不匹配，请授权 DSH-Documents。" >&2; exit 1; }; ' +
    'python3 uml-office/fast.py render ' + input + ' -o ' + quote(relative(ROOT, out)) +
    (sheet ? ' && python3 -I -c ' + quote(namesScript) + ' ' + input : '')
  const spec = shell.resolve({ command, workdir: ROOT, sandboxPolicy, signal, timeoutMs: 240000, onExpiry: 'kill', stdoutMaxBytes: 65536 })
  check(spec.workdir === ROOT, 'UML 工作目录不匹配，已停止。')
  const run = await shell.execute(spec)
  const result = await run.result()
  const text = result.stdout.text
  check(!result.timedOut && !result.aborted, 'UML 渲染超时或被中止。')
  check(result.exitCode === 0 && text.split(/\r?\n/).some(line => line.trim() === 'OK: ' + out), (result.stderr.text || text || 'UML 没有返回成功标记。').trim().slice(-600))
  const pages = await pagesIn(out, true)
  if (sheet) {
    const labels = JSON.parse(text.match(/^SHEETS: (\[.*\])\r?$/m)?.[1] || '[]')
    if (labels.length === pages.length) pages.forEach((p, i) => { p.sheet = labels[i] })
  }
  return pages
}

export const inject = ['webServer', 'agents', 'workingDirectory', 'sandboxPolicy', 'workspaceFiles']
export function apply(ctx) {
  const jobs = new Map()
  let queue = Promise.resolve(), disposed = false
  async function drop(id) {
    const job = jobs.get(id)
    if (!job) return
    jobs.delete(id)
    job.controller.abort()
    await job.done?.catch(() => {})
    await release(job.temp)
  }
  ctx.effect(() => {
    const unregister = ctx.webServer.register({ kind: 'exact', path: ROUTE, auth: 'required', async handler(req, res, peer) {
      const reply = (status, data) => {
        if (res.destroyed || res.writableEnded) return
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(JSON.stringify(data))
      }
      if (disposed || peer?.principal?.kind !== 'owner' || req.method !== 'POST' || req.headers['x-uml-view'] !== '1' ||
          req.headers['content-type'] !== 'application/json' || (req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))) return reply(403, {error:'需要本机授权。'})
      let id
      try {
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) { body += chunk; check(body.length <= 12288, '请求过长') }
        const { sessionId, source, folder, lease } = JSON.parse(body)
        check(typeof sessionId === 'string' && sessionId.length <= 160, '无效会话')
        if (lease) {
          if (jobs.get(lease)?.sessionId === sessionId) await drop(lease)
          return reply(200, {})
        }
        check(typeof source === 'string' && /\.(xlsx|docx|pptx)$/i.test(source), '仅支持 DOCX、XLSX、PPTX。')
        check(await ctx.workspaceFiles.scopeOf(sessionId), '会话不可用。')
        const session = ctx.agents.get(sessionId)?.session
        check(!session || !ctx.workingDirectory.host(session), '只支持本机工作区。')
        const input = await local(source)
        if (folder !== undefined) return reply(200, { pages: await pagesIn(folder, false) })
        check(!disposed && !res.destroyed && jobs.size < 12, '请关闭不再使用的预览后重试。')
        id = randomUUID()
        const job = { sessionId, controller: new AbortController() }
        jobs.set(id, job)
        res.once('close', () => { if (!res.writableFinished) void drop(id) })
        job.done = queue.then(() => {
          job.controller.signal.throwIfAborted()
          return render(ctx, sessionId, input, job.controller.signal, job)
        })
        queue = job.done.catch(() => {})
        const pages = await job.done
        if (res.destroyed || disposed) return await drop(id)
        reply(200, {pages, lease:id})
      } catch (error) {
        if (id) await drop(id)
        reply(400, { error: String(error.message || error).slice(-600) })
      }
    } })
    return async () => {
      disposed = true
      unregister()
      await Promise.all([...jobs.keys()].map(drop))
    }
  })
}
