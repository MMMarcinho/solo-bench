#!/usr/bin/env python3
"""Create a fresh source-only agent workspace, never copy the grader."""
from pathlib import Path
import argparse, shutil, subprocess, sys
root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--case', default='01-chatbot', choices=["01-chatbot", "02-GPT6 介绍页滚动效果", "03-cyberpunk-tactics", "04-creation-dialog-race", "05-stream-editor-continuity", "06-board-placement-lock", "07-notebook-preview-preference", "08-pan-without-text-flash", "09-touch-handoff", "10-preview-fallback", "11-single-push", "12-chapter-handoff", "13-build-ownership"])
parser.add_argument('destination')
args = parser.parse_args()
destination = Path(args.destination).expanduser().resolve()
if destination.exists():
    raise SystemExit('Refusing to overwrite an existing path: '+str(destination))
if root == destination or root in destination.parents:
    raise SystemExit('Place the candidate outside the benchmark root to prevent grader leakage.')
source = root/'case'/args.case/('source' if args.case == '01-chatbot' else 'starter')
verification = subprocess.run(
    [sys.executable, str(root/'tools'/'verify-source.py'), '--case', args.case],
    stdout=subprocess.PIPE, text=True,
)
if verification.returncode:
    if verification.stdout:
        print(verification.stdout, file=sys.stderr, end='')
    raise SystemExit('Refusing to copy a starter that did not pass source verification.')
shutil.copytree(source, destination)
print(destination)
