#!/usr/bin/env python3
"""Verify immutable source for one or all discovered cases; no network or writes."""
from pathlib import Path
import argparse
import hashlib
import json
import sys


root = Path(__file__).resolve().parents[1]


def verify_case(case_id):
    case = root / 'case' / case_id
    manifest = case / 'source.sha256.json'
    source = case / ('source' if case_id == '01-chatbot' else 'starter')
    try:
        if manifest.is_symlink() or source.is_symlink():
            raise ValueError('Source and hash manifest must not be symbolic links')
        expected = json.loads(manifest.read_text(encoding='utf-8'))
        if not isinstance(expected, dict):
            raise ValueError('Source hash manifest must be a JSON object')
        if not source.is_dir():
            raise ValueError('Missing source directory')
        actual = {}
        for p in sorted(source.rglob('*')):
            if p.is_symlink():
                raise ValueError('Symbolic link in frozen source: ' + p.relative_to(source).as_posix())
            if p.is_file():
                actual[p.relative_to(source).as_posix()] = hashlib.sha256(p.read_bytes()).hexdigest()
        changed = [p for p in expected if expected[p] != actual.get(p)]
        extra = sorted(set(actual) - set(expected))
        return {'ok': not changed and not extra, 'verified_files': len(expected),
                'missing_or_changed': changed, 'unexpected': extra}
    except (OSError, ValueError) as error:
        return {'ok': False, 'verified_files': 0, 'missing_or_changed': [],
                'unexpected': [], 'error': str(error)}


def main():
    parser = argparse.ArgumentParser()
    case_ids = sorted(
        p.name for p in (root / 'case').iterdir()
        if p.is_dir() and not p.is_symlink() and (p / 'case.json').is_file()
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--case', default='01-chatbot', choices=case_ids)
    mode.add_argument('--all', action='store_true',
                      help='Verify every discovered case and report failures independently')
    args = parser.parse_args()
    if args.all:
        cases = [{'case_id': case_id, **verify_case(case_id)} for case_id in case_ids]
        passed = [case for case in cases if case['ok']]
        report = {'ok': bool(cases) and len(passed) == len(cases),
                  'total_cases': len(cases), 'verified_cases': len(passed),
                  'verified_files': sum(case['verified_files'] for case in passed),
                  'cases': cases}
    else:
        report = verify_case(args.case)
    print(json.dumps(report, indent=2))
    return 0 if report['ok'] else 1


if __name__ == '__main__':
    sys.exit(main())
