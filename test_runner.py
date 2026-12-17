"""Isolated tests for the pinned engine loader; no real documents or downloads."""
import hashlib
import io
import tarfile
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

import runner


def archive(path, names):
    with tarfile.open(path, 'w') as out:
        for name in names:
            item = tarfile.TarInfo(name)
            item.size = 3
            out.addfile(item, io.BytesIO(b'abc'))
    return hashlib.sha256(path.read_bytes()).hexdigest()


class ColdStart(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        base = Path(tmp.name)
        self.root = base / 'cache'
        self.root.mkdir()
        (self.root / 'lock').touch()
        self.src = base / 'dsoffice.bin'
        self.src.write_bytes(b'abcdefghij')
        leaves = [hashlib.sha256(part).digest() for part in (b'abcd', b'efgh', b'ij')]
        self.enterContext(patch.multiple(runner, SIZE=10, BLOCK=4,
                                         ROOT_HASH=hashlib.sha256(b''.join(leaves)).hexdigest()))
        self.resources = base / 'resources.tar'
        self.fast = SimpleNamespace(FAST=base, ORIGINAL=Mock(), prepare=Mock(),
                                    RES_HASH=archive(self.resources, ['package/program/program/fundamentalrc']))
        runtime = archive(base / 'runtime.tar', ['CJK.otf', 'glibc/ld-linux-aarch64.so.1'])
        self.office = SimpleNamespace(CACHE=self.root, BASE=base, BIN='package/bin/dsoffice',
                                      ARCHIVES={'runtime.tar': runtime})

    def test_cold_then_warm_preserves_lock(self):
        lock = (self.root / 'lock').stat().st_ino
        runner.prepare(self.fast, self.office)
        self.fast.ORIGINAL.assert_called_once()
        self.fast.prepare.assert_not_called()
        self.assertEqual((self.root / 'lock').stat().st_ino, lock)
        self.assertEqual((self.root / 'ready').read_bytes(), b'0.2.4')
        self.assertEqual((self.root / self.office.BIN).resolve(), self.src)
        self.assertEqual((self.root / 'CJK.otf').read_bytes(), b'abc')
        with patch.object(runner, 'restore', side_effect=AssertionError('unexpected cold load')):
            runner.prepare(self.fast, self.office)
        self.fast.prepare.assert_called_once()

    def expect_fallback(self):
        self.fast.prepare.reset_mock()
        runner.prepare(self.fast, self.office)
        self.fast.prepare.assert_called_once()
        self.fast.ORIGINAL.assert_not_called()
        self.assertEqual(list(self.root.iterdir()), [self.root / 'lock'])

    def test_rejects_reordered_chunks_changed_tail_and_wrong_size(self):
        for data in (b'efghabcdij', b'abcdefghiX', b'abcdefghi', b'abcdefghijk'):
            with self.subTest(data=data):
                self.src.write_bytes(data)
                self.expect_fallback()

    def test_bad_archive_and_unsafe_names_never_publish(self):
        self.resources.write_bytes(b'changed')
        self.expect_fallback()
        self.fast.RES_HASH = archive(self.resources, ['../escaped'])
        self.expect_fallback()
        self.assertFalse((self.root / 'escaped').exists())

    def test_unavailable_threads_or_short_read_uses_verified_serial_loader(self):
        with patch('concurrent.futures.ThreadPoolExecutor', side_effect=RuntimeError('threads')):
            self.expect_fallback()
        with patch('os.pread', return_value=b''):
            self.expect_fallback()

    def test_partial_cache_keeps_original_recovery(self):
        (self.root / 'package').mkdir()
        with patch.object(runner, 'restore', side_effect=AssertionError('unexpected cold load')):
            runner.prepare(self.fast, self.office)
        self.fast.prepare.assert_called_once()


if __name__ == '__main__':
    unittest.main()
