"""Exercise the public source verifier with a disposable multi-case catalog."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


class VerifySourceTest(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.repo = Path(scratch.name) / 'benchmark'
        tools = self.repo / 'tools'
        tools.mkdir(parents=True)
        shutil.copyfile(Path(__file__).with_name('verify-source.py'), tools / 'verify-source.py')
        self.case_root = self.repo / 'case'
        self.case_root.mkdir()
        (self.case_root / '00-intro').mkdir()

    def make_case(self, name):
        case = self.case_root / name
        source = case / ('source' if name == '01-chatbot' else 'starter')
        source.mkdir(parents=True)
        (case / 'case.json').write_text(json.dumps({'case_id': name}), encoding='utf-8')
        (source / 'index.html').write_bytes(b'original')
        (case / 'source.sha256.json').write_text(
            json.dumps({'index.html': hashlib.sha256(b'original').hexdigest()}), encoding='utf-8')
        return source

    def run_verify(self, *args):
        run = subprocess.run(
            [sys.executable, str(self.repo / 'tools' / 'verify-source.py'), *args],
            cwd=self.repo.parent, capture_output=True, text=True,
        )
        report = json.loads(run.stdout) if run.stdout else None
        return run, report

    def test_all_uses_discovery_and_preserves_case_identity(self):
        self.make_case('01-chatbot')
        self.make_case('42-多语言')
        self.make_case('99-last')
        run, report = self.run_verify('--all')
        self.assertEqual(run.returncode, 0, run.stderr)
        self.assertTrue(report['ok'])
        self.assertEqual((report['total_cases'], report['verified_cases'], report['verified_files']), (3, 3, 3))
        self.assertEqual([case['case_id'] for case in report['cases']],
                         ['01-chatbot', '42-多语言', '99-last'])

    def test_all_reports_every_failure_and_continues(self):
        first = self.make_case('01-chatbot')
        second = self.make_case('02-bad-manifest')
        third = self.make_case('03-unexpected')
        self.make_case('04-later-clean')
        (first / 'index.html').unlink()
        (second.parent / 'source.sha256.json').write_text('not json', encoding='utf-8')
        (third / 'unexpected.txt').touch()
        run, report = self.run_verify('--all')
        self.assertEqual(run.returncode, 1)
        self.assertFalse(report['ok'])
        self.assertEqual((report['total_cases'], report['verified_cases'], report['verified_files']), (4, 1, 1))
        first_row, second_row, third_row, last_row = report['cases']
        self.assertEqual(first_row['missing_or_changed'], ['index.html'])
        self.assertIn('error', second_row)
        self.assertEqual(third_row['unexpected'], ['unexpected.txt'])
        self.assertTrue(last_row['ok'])

    def test_empty_catalog_is_not_success(self):
        run, report = self.run_verify('--all')
        self.assertEqual(run.returncode, 1)
        self.assertFalse(report['ok'])
        self.assertEqual(report['cases'], [])

    def test_default_and_explicit_single_case_keep_existing_shape(self):
        self.make_case('01-chatbot')
        self.make_case('42-other')
        expected = {'ok': True, 'verified_files': 1, 'missing_or_changed': [], 'unexpected': []}
        for args in ((), ('--case', '42-other')):
            run, report = self.run_verify(*args)
            self.assertEqual(run.returncode, 0)
            self.assertEqual(report, expected)

    def test_modes_are_mutually_exclusive(self):
        self.make_case('01-chatbot')
        run, report = self.run_verify('--all', '--case', '01-chatbot')
        self.assertNotEqual(run.returncode, 0)
        self.assertIsNone(report)

    def test_symbolic_links_are_rejected_even_if_bytes_match(self):
        source = self.make_case('01-chatbot')
        elsewhere = self.repo.parent / 'outside.html'
        elsewhere.write_bytes(b'original')
        (source / 'index.html').unlink()
        (source / 'index.html').symlink_to(elsewhere)
        run, report = self.run_verify()
        self.assertEqual(run.returncode, 1)
        self.assertIn('Symbolic link in frozen source', report['error'])
        self.assertEqual(elsewhere.read_bytes(), b'original')


if __name__ == '__main__':
    unittest.main()
