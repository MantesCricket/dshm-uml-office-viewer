"""DSHM UML PDF runner. Only the empty-cache path differs from the serial loader."""
import os
import sys
import threading

# Release constant for the pinned 0.2.4 executable (whole SHA-256: 5a86aa45…80442ef).
# SHA-256 of concatenated raw SHA-256 digests in file order. Last block is short.
# Never construct the trusted reference from the device's input at run time.
SIZE = 225597192
BLOCK = 4 * 1024**2
ROOT_HASH = '8f32d38e3abe99b190ca88853b2457b72347bd16e7f9920acc945fbf2572ae21'


def identity(info):
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


def checked_unpack(path, digest, stage):
    """Only pinned, uncompressed regular-file archives in a fresh private directory."""
    import hashlib
    import io
    import tarfile
    from pathlib import Path

    limit = 24 * 1024**2
    with path.open('rb') as handle:
        data = handle.read(limit + 1)
    if len(data) > limit or hashlib.sha256(data).hexdigest() != digest:
        raise ValueError('资源校验失败')
    with tarfile.open(fileobj=io.BytesIO(data), mode='r:') as archive:
        for item in archive:
            name = Path(item.name)
            if not name.parts or name.is_absolute() or '..' in name.parts:
                raise ValueError('资源路径无效')
            target = stage / name
            if item.isdir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            if not item.isfile() or item.issparse():
                raise ValueError('不支持的资源类型')
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('xb') as out:
                start = item.offset_data
                if out.write(memoryview(data)[start:start + item.size]) != item.size:
                    raise OSError('资源写入不完整')
            if item.mode & 0o111:
                target.chmod(0o700)


def restore(fast, office, stage):
    import hashlib
    import stat
    from concurrent.futures import ThreadPoolExecutor

    src = fast.FAST / 'dsoffice.bin'
    initial = src.lstat()
    if not stat.S_ISREG(initial.st_mode) or initial.st_size != SIZE:
        raise ValueError('快速副本大小或类型异常')
    with src.open('rb', buffering=0) as handle:
        fd = handle.fileno()

        def leaf(offset):
            length = min(BLOCK, SIZE - offset)
            buf = os.pread(fd, length, offset)
            if len(buf) != length:
                raise OSError('主程序读取不完整')
            return hashlib.sha256(buf).digest()

        # map preserves order; workers retain at most three blocks, not a 215 MiB copy.
        with ThreadPoolExecutor(max_workers=3) as pool:
            leaves = pool.map(leaf, range(0, SIZE, BLOCK))
            checked_unpack(fast.FAST / 'resources.tar', fast.RES_HASH, stage)
            checked_unpack(office.BASE / 'runtime.tar', office.ARCHIVES['runtime.tar'], stage)
            if hashlib.sha256(b''.join(leaves)).hexdigest() != ROOT_HASH:
                raise ValueError('主程序分块校验失败')
        if not identity(initial) == identity(os.fstat(fd)) == identity(src.lstat()):
            raise ValueError('校验过程中主程序已变化')

    exe = stage / office.BIN
    exe.parent.mkdir(parents=True, exist_ok=True)
    exe.symlink_to(src)
    (stage / 'glibc/ld-linux-aarch64.so.1').chmod(0o700)
    for name in (office.BIN, 'CJK.otf', 'package/program/program/fundamentalrc'):
        if not (stage / name).is_file():
            raise ValueError('资源不完整')
    (stage / 'ready').write_text('0.2.4')


def prepare(fast, office):
    # office.main holds its existing exclusive lock until conversion completes.
    root = office.CACHE
    if (root / 'ready').is_file() or any(p.name != 'lock' for p in root.iterdir()):
        return fast.prepare()
    import tarfile
    import tempfile
    import time
    from pathlib import Path

    start = time.monotonic()
    try:
        with tempfile.TemporaryDirectory(dir=root, prefix='cold-') as tmp:
            stage = Path(tmp)
            restore(fast, office, stage)
            # Nothing incomplete is marked usable. Never replace the cache lock.
            for name in ('CJK.otf', 'glibc', 'package', 'ready'):
                (stage / name).rename(root / name)
    except (OSError, ValueError, RuntimeError, ImportError, tarfile.TarError) as error:
        # The original path verifies the whole executable and the archives itself.
        print('并行恢复未完成，回退原校验流程：', type(error).__name__, flush=True)
        return fast.prepare()
    print(f'并行恢复完成：{time.monotonic() - start:.2f} 秒', flush=True)
    return fast.ORIGINAL()


def load_engines(digests):
    # Do not import from a writable project directory (shadow modules / stale pyc).
    import hashlib
    from pathlib import Path
    from types import ModuleType
    for name in ('office', 'fast'):
        path = Path.cwd() / 'uml-office' / (name + '.py')
        if path.resolve() != path:
            raise ValueError('不支持引擎符号链接')
        code = path.read_bytes()
        if hashlib.sha256(code).hexdigest() != digests[path.name]:
            raise ValueError('UML Office 脚本校验失败')
        mod = ModuleType(name)
        mod.__file__ = str(path)
        sys.modules[name] = mod
        exec(compile(code, str(path), 'exec'), mod.__dict__)
    return sys.modules['fast'], sys.modules['office']


def main():
    import json
    # The previously loaded 2.3 host can still read this file before a reload.
    if sys.argv[1:2] == ['pdf']:
        digests = {
            'fast.py': 'fe3e6a6e01e51dc3c6eaae6bdba36376a203a79ea826ea97318e4c7974df1649',
            'office.py': 'e3fb26baf4378f8fcc458ee71f06b16a4d1e1b1bf89edab7134cdd954b46f421',
        }
    else:
        digests = json.loads(sys.argv.pop(1))
    fast, office = load_engines(digests)
    original = office.worker

    def worker(*args):
        threading.Thread(target=__import__, args=('pypdf',), daemon=True).start()
        return original(*args)

    office.worker = worker
    office.prepare = lambda: prepare(fast, office)
    office.main()


if __name__ == '__main__':
    main()
