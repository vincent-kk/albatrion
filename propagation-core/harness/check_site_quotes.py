"""Check every row of the reuse decision site files: the quote occurs on the cited line of the cited file."""
import collections
import csv
import os
import sys

ROOT = '/Users/Vincent/Workspace/albatrion/packages/canard/schema-form/'
bad = 0
classes = collections.Counter()
cache = {}
for path in sys.argv[1:]:
    rows = list(csv.reader(open(path), delimiter='\t', quoting=csv.QUOTE_NONE))
    header = rows[0]
    for row in rows[1:]:
        if len(row) != len(header):
            print('COLUMNS', path, row[:2]); bad += 1; continue
        r = dict(zip(header, row))
        if r['class'] == '=':
            classes['decided'] += 1; continue
        file = ROOT + r['file']
        if not os.path.exists(file):
            print('NOFILE', r['id'], r['file']); bad += 1; continue
        lines = cache.setdefault(file, open(file).read().split('\n'))
        n = int(r['line'])
        if n < 1 or n > len(lines) or r['quote'] not in lines[n - 1] or len(r['quote']) < 20:
            print('MISMATCH', r['id'], r['file'], n, r['quote'][:60]); bad += 1
        if r['class'] != '+':
            classes[r['class']] += 1
print('mismatches', bad, dict(classes))
