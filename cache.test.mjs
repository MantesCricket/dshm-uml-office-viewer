import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { createPreviewCache } from './cache.js'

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
