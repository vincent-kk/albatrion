import json, sys
def load(p):
    d = json.load(open(p)); m = {}
    for f in d.get('testResults', []):
        n = f['name'].split('schema-form/')[-1]
        for t in f.get('assertionResults', []):
            m[(n, t['fullName'])] = t['status']
    return m
for label in ('unit', 'render', 'notify'):
    a = load(sys.argv[1] + '/' + label + '.json'); b = load(sys.argv[2] + '/' + label + '.json')
    red = lambda m: sum(1 for v in m.values() if v != 'passed')
    print(f"## {label}: before {len(a)} tests, {red(a)} not passed; after {len(b)} tests, {red(b)} not passed")
    newred = [k for k in b if b[k] != 'passed' and a.get(k) == 'passed']
    newgreen = [k for k in b if b[k] == 'passed' and k in a and a[k] != 'passed']
    gone = [k for k in a if k not in b]; new = [k for k in b if k not in a]
    newred_new = [k for k in new if b[k] != 'passed']
    print(f"passed -> not passed: {len(newred)}; not passed -> passed: {len(newgreen)}; titles gone: {len(gone)}; titles new: {len(new)} (of them not passed: {len(newred_new)})")
    for tag, lst in (('RED', newred), ('GREEN', newgreen), ('GONE', gone), ('NEWRED', newred_new)):
        for k in sorted(lst)[:40]: print(f"- {tag} | {k[0]} | {k[1][:170]}")
    byfile = {}
    for k in new: byfile[k[0]] = byfile.get(k[0], 0) + 1
    for f, c in sorted(byfile.items(), key=lambda x: -x[1])[:15]: print(f"- NEW x{c} | {f}")
