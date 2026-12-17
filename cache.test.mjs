import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { createPreviewCache } from './cache.js'
import { appCacheRoot, createDiskCache } from './disk.js'
import { mkdtemp, readdir, rmdir, writeFile, readFile, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const signal = new AbortController().signal
const bytes = () => Buffer.from('ok')
const unexpected = () => assert.fail('unexpected conversion')

test('a queued conversion never delays a hit; closing one reader preserves the other', async () => {
  const cache = createPreviewCache()
  const stop = new AbortController()
  const gate = Promise.withResolvers()
  await cache.get('a', '1', signal, bytes)
  const owner = cache.get('b', '1', stop.signal, () => gate.promise)
  const other = cache.get('b', '1', signal, unexpected)
  stop.abort()
  await assert.rejects(owner, { name: 'AbortError' })
  assert.equal((await cache.get('a', '1', signal, unexpected)).status, 'hit')
  gate.resolve(bytes())
  assert.equal((await other).status, 'shared')
  await cache.dispose()
})

test('quick remount rejoins an orphan; an abandoned task is aborted', async () => {
  const cache = createPreviewCache({ graceMs: 30 })
  const gate = Promise.withResolvers()
  const first = new AbortController()
  const p = cache.get('a', '1', first.signal, () => gate.promise)
  await Promise.resolve()
  first.abort()
  await assert.rejects(p, { name: 'AbortError' })
  const remount = cache.get('a', '1', signal, unexpected)
  gate.resolve(bytes())
  assert.equal((await remount).status, 'shared')
  const second = new AbortController()
  let running
  const abandoned = cache.get('b', '1', second.signal, s => {
    running = s
    return new Promise((_, reject) => s.addEventListener('abort', () => reject(s.reason)))
  })
  await Promise.resolve()
  second.abort()
  await assert.rejects(abandoned)
  await wait(60)
  assert.equal(running.aborted, true)
  assert.equal((await cache.get('b', '1', signal, bytes)).status, 'miss')
  await cache.dispose()
})

test('LRU, byte budget, idle expiry, oversize results and dispose', async () => {
  const cache = createPreviewCache({ maxEntries: 2, maxBytes: 4, idleMs: 60 })
  const get = async (k, size = 2) => (await cache.get(k, '1', signal, () => Buffer.alloc(size))).status
  assert.equal(await get('a'), 'miss')
  await get('b')
  assert.equal(await get('a'), 'hit')
  await get('c')
  assert.equal(await get('a'), 'hit')
  assert.equal(await get('b'), 'miss')
  await get('d', 3)
  assert.equal(await get('b'), 'miss')
  await get('oversize', 5)
  assert.equal(await get('oversize', 5), 'miss')
  assert.equal(await get('b'), 'hit')
  await wait(100)
  assert.equal(await get('b'), 'miss')
  await cache.dispose()
  await assert.rejects(get('b'))
})

test('changed content, rejected requests and independent sessions cannot yield stale hits', async () => {
  const cache = createPreviewCache()
  await cache.get('a/file', '1:old', signal, bytes)
  assert.equal((await cache.get('b/file', '1:old', signal, bytes)).status, 'miss')
  await assert.rejects(cache.get('a/file', '1:new', signal, () => { throw Error('failed') }), /failed/)
  assert.equal((await cache.get('a/file', '1:new', signal, bytes)).status, 'miss')
  assert.equal((await cache.get('a/file', '1:new', signal, unexpected)).status, 'hit')
  await cache.dispose()
})

test('persistence fails closed outside the private sandbox', () => {
  assert.equal(appCacheRoot('/storage/Users/currentUser/Download'), undefined)
  assert.equal(appCacheRoot('/data/storage/el2/base/haps/phone/files/../../files'), undefined)
  assert.equal(appCacheRoot('/data/storage/el2/base/haps/phone/files'), '/data/storage/el2/base/haps/phone/cache')
  assert.equal(createDiskCache(undefined, 'test'), undefined)
})

test('disk: reuse validated bytes only; isolate revisions, sessions, engines, corruption and expiry', async () => {
  const root = await mkdtemp(join(tmpdir(), 'office-cache-test-'))
  const dir = join(root, 'uml-office-15cfb922-v1')
  const disk = createDiskCache(root, 'test', { limit: 1 })
  const pdf = Buffer.from('%PDF-1.6\npreview\n%%EOF')
  try {
    const first = createPreviewCache({ disk })
    assert.equal((await first.get('a', '1', signal, () => pdf)).status, 'miss')
    await first.dispose()
    const fresh = createPreviewCache({ disk: createDiskCache(root, 'test') })
    const cached = await fresh.get('a', '1', signal, unexpected)
    assert.equal(cached.status, 'disk')
    assert.deepEqual(cached.data, pdf)
    await fresh.dispose()
    assert.equal(await disk.load('b', '1', signal), undefined)
    assert.equal(await disk.load('a', '2', signal), undefined)
    const upgraded = createDiskCache(root, 'new')
    assert.equal(await upgraded.load('a', '1', signal), undefined)
    await upgraded.flush()
    const path = join(dir, (await readdir(dir))[0])
    const raw = await readFile(path)
    raw[43] ^= 1
    await writeFile(path, raw)
    assert.equal(await disk.load('a', '1', signal), undefined)
    await disk.save('a', '1', pdf)
    await utimes(path, 1, 1)
    assert.equal(await disk.load('a', '1', signal), undefined)
    await disk.save('a', '2', pdf)
    await disk.save('a', '3', pdf)
    assert.equal((await readdir(dir)).length, 1)
  } finally {
    await disk.flush()
    await createDiskCache(root, 'test', { limit: 0 }).flush()
    await rmdir(dir)
    await rmdir(root)
  }
})

test('eager previews skip busy queues and share work with a real open', async () => {
  const cache = createPreviewCache()
  const gate = Promise.withResolvers()
  const warm = cache.get('a', '1', signal, () => gate.promise, true)
  assert.equal(await cache.get('b', '1', signal, unexpected, true), undefined)
  const open = cache.get('a', '1', signal, unexpected)
  gate.resolve(bytes())
  assert.equal((await open).status, 'shared')
  assert.equal((await warm).status, 'miss')
  await cache.dispose()
})
