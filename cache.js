// One memory cache per live plugin instance. Optional host-only persistence.
export function createPreviewCache({
  maxBytes = 24 * 1024 ** 2, maxEntries = 8, idleMs = 20 * 60_000, graceMs = 1500, disk
} = {}) {
  const ready = new Map()
  const pending = new Map()
  let bytes = 0
  let tail = Promise.resolve()
  let closed = false

  function forget(key) {
    const entry = ready.get(key)
    if (!entry) return
    clearTimeout(entry.timer)
    ready.delete(key)
    bytes -= entry.data.length
  }

  function remember(key, fingerprint, data) {
    forget(key)
    if (closed || data.length > maxBytes || maxEntries < 1) return
    while (ready.size >= maxEntries || bytes + data.length > maxBytes) {
      forget(ready.keys().next().value)
    }
    const timer = setTimeout(() => forget(key), idleMs)
    timer.unref?.()
    ready.set(key, { fingerprint, data, timer })
    bytes += data.length
  }

  function enqueue(key, fingerprint, render) {
    if (pending.size >= 6) throw Error('预览任务较多，请稍后重试。')
    const id = JSON.stringify([key, fingerprint])
    const ctl = new AbortController()
    const job = { ctl, readers: 0, running: false, done: false }
    pending.set(id, job)
    // Only actual conversions enter the serial UML queue; hits never wait for it.
    job.promise = tail.then(async () => {
      ctl.signal.throwIfAborted()
      job.running = true
      const data = await render(ctl.signal)
      ctl.signal.throwIfAborted()
      remember(key, fingerprint, data)
      if (disk) void disk.save(key, fingerprint, data)
      return data
    }).finally(() => {
      job.done = true
      clearTimeout(job.orphan)
      if (pending.get(id) === job) pending.delete(id)
    })
    tail = job.promise.then(() => {}, () => {})
    return job
  }

  async function get(key, fingerprint, signal, render, background = false) {
    signal.throwIfAborted()
    if (closed) throw Error('预览服务已关闭。')
    const hit = ready.get(key)
    if (hit?.fingerprint === fingerprint) {
      remember(key, fingerprint, hit.data)
      return { data: hit.data, status: 'hit' }
    }
    if (hit) forget(key)
    const id = JSON.stringify([key, fingerprint])
    if (disk && !pending.has(id)) {
      const data = await disk.load(key, fingerprint, signal)
      signal.throwIfAborted()
      if (closed) throw Error('预览服务已关闭。')
      const recent = ready.get(key)
      if (recent?.fingerprint === fingerprint) return { data: recent.data, status: 'hit' }
      if (data) {
        remember(key, fingerprint, data)
        return { data, status: 'disk' }
      }
    }
    const existing = pending.get(id)
    const join = existing && !existing.ctl.signal.aborted
    if (background && !join && pending.size) return
    const job = join ? existing : enqueue(key, fingerprint, render)
    clearTimeout(job.orphan)
    job.readers++
    let cancel
    const cancelled = new Promise((_, reject) => {
      cancel = () => reject(signal.reason)
      signal.addEventListener('abort', cancel, { once: true })
    })
    try {
      const data = await Promise.race([job.promise, cancelled])
      signal.throwIfAborted()
      return { data, status: join ? 'shared' : 'miss' }
    } finally {
      signal.removeEventListener('abort', cancel)
      if (--job.readers === 0 && !job.done) {
        // A quick tab remount may reclaim a running conversion, not a queued one.
        if (!job.running || closed) job.ctl.abort()
        else job.orphan = setTimeout(() => job.ctl.abort(), graceMs)
      }
    }
  }

  function dispose() {
    closed = true
    for (const key of ready.keys()) forget(key)
    for (const job of pending.values()) {
      clearTimeout(job.orphan)
      job.ctl.abort()
    }
    return tail.then(() => disk?.flush())
  }
  return { get, dispose }
}
