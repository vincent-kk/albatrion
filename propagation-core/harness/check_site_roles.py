"""Check the roles file: every C and S row of the site files has one role; f and model quotes occur on their lines."""
import collections
import csv
import sys

ROOT = '/Users/Vincent/Workspace/albatrion/packages/canard/schema-form/'
MODEL = ROOT + 'src/core/engine/assets/MODEL.md'
roles_path, site_paths = sys.argv[1], sys.argv[2:]
sites = {}
for path in site_paths:
    for row in list(csv.reader(open(path), delimiter='\t', quoting=csv.QUOTE_NONE))[1:]:
        if row[1] in ('C', 'S'):
            sites[row[0]] = row[1]
rows = list(csv.reader(open(roles_path), delimiter='\t', quoting=csv.QUOTE_NONE))
header, bad, seen = rows[0], 0, {}
count = collections.Counter()
families = collections.defaultdict(list)
cache = {}
def line_of(path, n):
    lines = cache.setdefault(path, open(path).read().split('\n'))
    return lines[n - 1] if 1 <= n <= len(lines) else ''
allowed = {'C': set('VXGMDO'), 'S': set('IPO')}
for row in rows[1:]:
    if len(row) != len(header):
        print('COLUMNS', row[:2]); bad += 1; continue
    r = dict(zip(header, row))
    kind = sites.get(r['id'])
    if kind is None:
        print('UNKNOWN ID', r['id']); bad += 1; continue
    if r['id'] in seen:
        print('DUPLICATE', r['id']); bad += 1
    seen[r['id']] = r['role']
    if r['role'] not in allowed[kind]:
        print('ROLE', r['id'], r['role']); bad += 1
    count[kind + ':' + r['role']] += 1
    if kind == 'C' and r['role'] in 'VXG':
        families[r['family']].append(r['id'])
        if not r['family'] or len(r['f_quote']) < 20 or r['f_quote'] not in line_of(ROOT + r['f_file'], int(r['f_line'] or 0)):
            print('F QUOTE', r['id'], r['f_file'], r['f_line']); bad += 1
    if r['role'] == 'M':
        if len(r['model_quote']) < 20 or r['model_quote'] not in line_of(MODEL, int(r['model_line'] or 0)):
            print('MODEL QUOTE', r['id'], r['model_line']); bad += 1
for missing in sorted(set(sites) - set(seen)):
    print('NO ROLE', missing); bad += 1
print('problems', bad, dict(sorted(count.items())))
for name, ids in sorted(families.items(), key=lambda kv: -len(kv[1])):
    print(len(ids), name, ' '.join(ids))
