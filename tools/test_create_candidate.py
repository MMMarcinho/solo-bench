"""Regression tests for the public candidate creation command."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


class CreateCandidateTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        workspace = Path(temp.name)
        self.repo = workspace / 'bench'
        self.outside = workspace / 'candidate'
        tools = self.repo / 'tools'
        tools.mkdir(parents=True)
        for script in ('create-candidate.py', 'verify-source.py'):
            shutil.copyfile(Path(__file__).with_name(script), tools / script)
        self.case = self.repo / 'case' / '98-synthetic-tool-test'
        self.starter = self.case / 'starter'
        self.starter.mkdir(parents=True)
        (self.case / 'case.json').write_text(json.dumps({'case_id': self.case.name}), encoding='utf-8')
        self.page = self.starter / 'index.html'
        self.page.write_text('original', encoding='utf-8')
        (self.case / 'source.sha256.json').write_text(json.dumps({
            'index.html': hashlib.sha256(self.page.read_bytes()).hexdigest(),
        }), encoding='utf-8')

    def call_tool(self):
        return subprocess.run(
            [sys.executable, str(self.repo / 'tools' / 'create-candidate.py'),
             '--case', self.case.name, str(self.outside)],
            cwd=self.outside.parent, capture_output=True, text=True,
        )

    def assert_refused(self, expected):
        result = self.call_tool()
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, '')
        self.assertIn(expected, result.stderr)
        self.assertFalse(self.outside.exists())

    def test_clean_starter(self):
        result = self.call_tool()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), str(self.outside.resolve()))
        self.assertEqual(list(self.outside.iterdir()), [self.outside / 'index.html'])
        self.assertEqual((self.outside / 'index.html').read_bytes(), self.page.read_bytes())

    def test_manifest_required(self):
        (self.case / 'case.json').unlink()
        self.assert_refused('invalid choice')

    def test_linked_case_refused(self):
        detached = self.repo.parent / 'not-a-repo-case'
        self.case.rename(detached)
        self.case.symlink_to(detached, target_is_directory=True)
        self.assert_refused('invalid choice')

    def test_changed_file(self):
        self.page.write_text('changed', encoding='utf-8')
        self.assert_refused('index.html')

    def test_missing_file(self):
        self.page.unlink()
        self.assert_refused('index.html')

    def test_unexpected_file(self):
        (self.starter / 'untracked.txt').touch()
        self.assert_refused('untracked.txt')

    def test_source_link_with_matching_bytes_is_not_copied(self):
        external = self.repo.parent / 'external.html'
        external.write_bytes(self.page.read_bytes())
        self.page.unlink()
        self.page.symlink_to(external)
        self.assert_refused('Symbolic link in frozen source')
        self.assertEqual(external.read_bytes(), b'original')

    def test_existing_candidate_not_modified(self):
        self.outside.mkdir()
        keep = self.outside / 'existing.txt'
        keep.write_text('keep me', encoding='utf-8')
        result = self.call_tool()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Refusing to overwrite', result.stderr)
        self.assertEqual(list(self.outside.iterdir()), [keep])
        self.assertEqual(keep.read_text(encoding='utf-8'), 'keep me')


if __name__ == '__main__':
    unittest.main()
