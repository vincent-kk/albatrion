#!/usr/bin/env python3
"""Count machine-bound paths and suspicious literals in the portable source tree."""

from pathlib import Path
import re
import sys

root = Path(sys.argv[1]).resolve()
users_path = b'/' + b'Users/'
private_path = b'/' + b'private/'
domain = re.compile(rb'@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}')
long_word = re.compile(rb'(?<![A-Za-z0-9])[A-Za-z0-9]{30,}(?![A-Za-z0-9])')
hex_hash = re.compile(rb'(?:[0-9a-f]{32}|[0-9a-f]{40}|[0-9a-f]{64}|[0-9a-f]{128})')
counts = [0, 0, 0, 0]
for path in sorted(root.rglob('*')):
    relative = path.relative_to(root)
    if relative.parts[0] == 'out' or '__pycache__' in relative.parts:
        continue
    if path.is_symlink():
        sys.exit(f'Unexpected source link in {relative}')
    if not path.is_file():
        continue
    data = path.read_bytes()
    matches = (data.count(users_path), data.count(private_path), len(domain.findall(data)))
    for index, count in enumerate(matches):
        counts[index] += count
    if any(matches):
        print(f'{relative}: host paths or domains {matches}', file=sys.stderr)
    is_record = 'fixed-records' in relative.parts
    counts[3] += sum(not (is_record and hex_hash.fullmatch(word)) for word in long_word.findall(data))
print(f'User paths={counts[0]}, private paths={counts[1]}, at-domains={counts[2]}, long alphanumeric strings={counts[3]}')
sys.exit(int(any(counts[:3])))
