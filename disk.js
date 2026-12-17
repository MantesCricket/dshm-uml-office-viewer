import { createHash, randomBytes } from 'node:crypto'
import { lstat, mkdir, open, readdir, realpath, rename, unlink } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

const MAX_FILE = 24 * 1024 ** 2
const PREFIX = 'uml-office-15cfb922-v1'
const sha = value => createHash('sha256').update(value).digest('hex')
const checksum = (key, data) => createHash('sha256').update(key).update(data).digest()

// Never persist in the document workspace, in Downloads, or beside the plugin.
export function appCacheRoot(home = process.env.DSHM_SANDBOX_HOME) {
  if (!home || !/^\/data\/storage\/el2\/base\/(?:haps\/(?:phone|tablet)\/)?files\/?$/.test(home)) return
  return join(dirname(resolve(home)), 'cache')
}

export function createDiskCache(root, engine, {
  ttl = 48 * 3600_000, limit = 16, budget = 64 * 1024 ** 2
} = {}) {
  if (!root) return undefined
  const dir = join(root, PREFIX)
  const id = (key, fingerprint) => sha(JSON.stringify([engine, key, fingerprint]))
  const finalName = /^[a-f0-9]{64}\.bin$/
  const tempName = /^[a-f0-9]{64}\.[a-f0-9]{16}\.tmp$/
  async function ensure() {
    if (await realpath(root) !== root) throw Error('Not a private cache root')
    await mkdir(dir, { recursive: true, mode: 0o700 })
    const info = await lstat(dir)
    if (!info.isDirectory() || await realpath(dir) !== dir) throw Error('Unsafe cache directory')
  }
  async function prune() {
    await ensure()
    const files = []
    const now = Date.now()
    for (const name of await readdir(dir)) {
      if (!finalName.test(name) && !tempName.test(name)) continue
      const path = join(dir, name)
      const stat = await lstat(path).catch(() => null)
      if (!stat?.isFile()) continue
      if (tempName.test(name)) {
        if (now - stat.mtimeMs > 3600_000) await unlink(path).catch(() => {})
      } else files.push({ path, stat })
    }
    let used = 0, count = 0
    for (const { path, stat } of files.sort((a,b) => b.stat.mtimeMs - a.stat.mtimeMs)) {
      if (now - stat.mtimeMs >= ttl || count >= limit || used + stat.size > budget) {
        await unlink(path).catch(() => {})
      } else { used += stat.size; count++ }
    }
  }
  async function load(key, fingerprint, signal) {
    const name = id(key, fingerprint)
    const file = join(dir, name + '.bin')
    try {
      if (await realpath(file) !== file) return
      const stat = await lstat(file)
      if (!stat.isFile() || stat.size < 41 || stat.size > MAX_FILE + 32 || Date.now() - stat.mtimeMs >= ttl) return
      const handle = await open(file, 'r')
      try {
        const raw = await handle.readFile({ signal })
        const data = raw.subarray(32)
        if (raw.length === stat.size && data.toString('ascii', 0, 5) === '%PDF-' &&
            data.subarray(-1024).includes('%%EOF') && raw.subarray(0,32).equals(checksum(name,data))) return data
      } finally { await handle.close() }
    } catch { /* Missing, evicted or unreadable: use the converter. */ }
  }
  async function save(key, fingerprint, data) {
    if (data.length > MAX_FILE || data.length + 32 > budget) return
    await ensure()
    const name = id(key, fingerprint)
    const temp = join(dir, `${name}.${randomBytes(8).toString('hex')}.tmp`)
    const handle = await open(temp, 'wx', 0o600)
    try {
      try {
        await handle.writeFile(checksum(name, data))
        await handle.writeFile(data)
      } finally { await handle.close() }
      await rename(temp, join(dir, name + '.bin'))
    } catch (error) {
      await unlink(temp).catch(() => {})
      throw error
    }
    await prune()
  }
  // Storage is opportunistic. A full or disabled cache must never break preview.
  let writes = prune().catch(() => {})
  return {
    load,
    save(key, fingerprint, data) {
      writes = writes.then(() => save(key, fingerprint, data)).catch(() => {})
      return writes
    },
    flush: () => writes
  }
}
