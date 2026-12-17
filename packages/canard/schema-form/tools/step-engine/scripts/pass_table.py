"""Print the PASS table of a copy from its run records. A proposition with no record on this copy prints NOT MEASURED.

Usage: python3 pass_table.py <tier2 label> [<tier3 label>] [<quality dir>]
The table is the only source of a pass in a report: nothing is stated as passing that this output does not show.
Records read: out/<L>-walls.txt, out/<L>-c2.log, out/<L>-runarr.log, out/array-tests/tests-new.json, out/tables-<L>-c3.md,
out/<L>-whole.json with out/<L>-whole.log (whole suite, new arm), out/<L3>-walls.txt and out/<L3>-time.log (against out/mm3b-time.log, both measured on bundles), <quality dir>/*.txt.
"""
from csv import DictReader
from pathlib import Path
import json
import os
import re
import sys
import time

BASE = 'STEP_ENGINE_TEST_BASELINE'
ROWS = 'STEP_ENGINE_DISTANCE_ROWS'
APART = str((Path(__file__).resolve().parent / '../judge-lists/internals-by-assertion.tsv').resolve())
DECIDED = str((Path(__file__).resolve().parent / '../judge-lists/decided-changes.tsv').resolve())


def baseline(name: str) -> str:
    import subprocess
    script = Path(__file__).resolve().parents[1] / 'paths.mjs'
    result = subprocess.run(['node', str(script), '--baseline', name], stdout=subprocess.PIPE, text=True)
    if result.returncode:
        sys.exit(result.returncode)
    return result.stdout.strip()


def stamp(path: str) -> str:
    return time.strftime('%m-%d %H:%M', time.localtime(os.path.getmtime(path)))


def read(path: str):
    return open(path, errors='replace').read() if os.path.exists(path) else None


def row(name: str, value: str, scope: str, path: str, verdict: str) -> None:
    when = stamp(path) if os.path.exists(path) else '-'
    print(f'| {name} | {value} | {verdict} | {scope} | {os.path.basename(path)} | {when} |')


def statuses(path: str) -> dict:
    """Read test outcomes from a live reporter or a portable four-column record."""
    if path.endswith('.tsv'):
        with open(path, newline='') as stream:
            return {(row['file'], row['title']): row['result']
                    for row in DictReader(stream, delimiter='\t')}
    out = {}
    for f in json.load(open(path))['testResults']:
        name = f['name'].split('schema-form/')[-1]
        for a in f['assertionResults']:
            out[(name, a['fullName'])] = a['status']
    return out


def main() -> None:
    root, label = str(Path(__file__).resolve().parents[1]), sys.argv[1]
    label3 = sys.argv[2] if len(sys.argv) > 2 else label + 't'
    quality = sys.argv[3] if len(sys.argv) > 3 else f'{root}/out/q-{label}'
    out = f'{root}/out'
    print(f'PASS table of {root} (labels {label}, {label3}), printed {time.strftime("%m-%d %H:%M")}\n')
    print('| proposition | value | verdict | measured over | record | record time |\n|---|---|---|---|---|---|')
    p = f'{out}/{label}-walls.txt'
    text = read(p)
    if text is None or 'end ' not in text:
        row('V reference differentials', 'NOT MEASURED', 'five differential scripts against the reference interpreter', p, '-')
    else:
        same, differ = text.count(' identical'), re.findall(r'cmp (\S+) DIFFERS', text)
        row('V reference differentials', f'{same} of {same + len(differ)} logs identical' + (f'; DIFFERS: {", ".join(differ)}' if differ else ''),
            'five differential scripts against the reference interpreter, 8 seeds each', p, 'pass' if not differ else 'FAIL')
    p = f'{out}/{label}-c2.log'
    text = read(p)
    if text is None:
        row('V plain forms against the product', 'NOT MEASURED', '8 seeds x 300 operations', p, '-')
    else:
        counts = re.findall(r'disagreements=(\d+)', text)
        zero = sum(1 for c in counts if c == '0')
        row('V plain forms against the product', f'{zero} of {len(counts)} seeds with 0 disagreements', '8 seeds x 300 operations', p, 'pass' if counts and zero == len(counts) else 'FAIL')
    p = f'{out}/{label}-runarr.log'
    text = read(p)
    if text is None:
        row('V array forms against the product', 'NOT MEASURED', '8 seeds x 300 operations', p, '-')
    else:
        counts = re.findall(r'disagreements=(\d+)', text)
        zero, core = sum(1 for c in counts if c == '0'), text.count('core=7 product=0')
        row('V array forms against the product', f'{zero} of {len(counts)} seeds with 0 disagreements; {core} seeds with every root on the new path', '8 seeds x 300 operations',
            p, 'pass' if counts and zero == len(counts) == core else 'FAIL')
    p = f'{root}/out/array-tests/tests-new.json'
    if not os.path.exists(p):
        row('E array test files', 'NOT MEASURED', '13 array test files, unit and render', p, '-')
    else:
        d = json.load(open(p))
        row('E array test files', f'{d["numPassedTests"]} of {d["numTotalTests"]}', '13 array test files, unit and render', p, 'pass' if d['numFailedTests'] == 0 else 'FAIL')
    p = f'{out}/tables-{label}-c3.md'
    text = read(p)
    if text is None:
        row('D distance (boundary)', 'NOT MEASURED', 'unit project only', p, '-')
        row('R one route', 'NOT MEASURED', 'unit project only', p, '-')
    else:
        defect = int(re.search(r'core defect or undetermined: (\d+)', text).group(1)) if 'core defect' in text else 0
        refused = sum(int(n) for n in re.findall(r'operation not implemented: [^\n]*?: (\d+) \(', text))
        tests = re.search(r'tests run (\d+)', text).group(1)
        apart = [line.split('\t') for line in open(APART) if line.strip() and not line.startswith('#')]
        details = re.findall(r'^DETAIL (.*)$', text, re.M)
        refusals = re.findall(r'operation not implemented: [^\n]*?\(e\.g\. ([^\n]*)\)', text)
        listed = [d for d in details + refusals if any(a[0] in d and a[1] in d for a in apart)]
        left = defect + refused - len(listed)
        row('D distance (boundary)', f'{left} (table: defect or undetermined {defect}, not implemented {refused}; of these {len(listed)} assert the product engine\'s internals, listed in internals-by-assertion.tsv)',
            f'unit project only, {tests} tests', p, 'pass' if left == 0 else 'FAIL')
        for d in details:
            if d not in listed:
                print(f'|   left | {d[-120:]} | | | | |')
        route = re.search(r'unrouted entry calls in tests (\d+); engine switches in tests (\d+)', text)
        # A switch is a root that met a settlement state of another engine; a test that installs the product's record by hand
        # (listed in internals-by-assertion.tsv) causes one by its own act, and is counted apart.
        by_hand = sum(1 for reason, d in re.findall(r'operation not implemented: ([^\n]*?): \d+ \(e\.g\. ([^\n]*)\)', text) if 'a settlement state of another engine' in reason and any(a[0] in d and a[1] in d for a in apart))
        switches = int(route.group(2)) - by_hand
        row('R one route', f'unrouted {route.group(1)}, switches {switches}' + (f' ({by_hand} more by tests that install the product\'s settlement record by hand, listed)' if by_hand else ''),
            f'unit project only, {tests} tests', p, 'pass' if route.group(1) == '0' and switches == 0 else 'FAIL')
    p = f'{out}/{label}-whole.json'
    if not os.path.exists(p):
        row('E whole suite, new arm against the base arm', 'NOT MEASURED', 'unit and render projects, every test file', p, '-')
    else:
        new, base = statuses(p), statuses(baseline(BASE))
        known = {(r['file'], r['name']): r for r in json.load(open(baseline(ROWS)))}
        only = [k for k, s in new.items() if s == 'failed' and base.get(k) == 'passed']
        messages = {}
        for f in json.load(open(p))['testResults']:
            name = f['name'].split('schema-form/')[-1]
            for a in f['assertionResults']:
                messages[(name, a['fullName'])] = (a.get('failureMessages') or [''])[0]
        apart_whole = [line.split('\t') for line in open(APART) if line.strip() and not line.startswith('#')]
        judges = [k for k in only if '/changed-set/' in k[0]]
        by_assertion = [k for k in only if k not in judges and any(a[0] in k[0] and a[1] in k[1] for a in apart_whole)]
        unjudged = [k for k in only if k not in judges and k not in by_assertion and 'NotOnContract(' in messages.get(k, '')]
        by_frame = [k for k in only if k not in judges and k not in by_assertion and k not in unjudged and k in known and known[k]['internals']]
        decided_rows = [line.rstrip('\n').split('\t') for line in open(DECIDED) if line.strip() and not line.startswith('#')] if os.path.exists(DECIDED) else []
        decided = [k for k in only if k not in judges and k not in by_assertion and k not in unjudged and k not in by_frame and any(d[0] in k[0] and d[1] in k[1] for d in decided_rows)]
        rest = [k for k in only if k not in judges and k not in by_assertion and k not in unjudged and k not in by_frame and k not in decided]
        exits = (read(f'{out}/{label}-whole.log') or '').count('Worker exited unexpectedly')
        pending = sum(1 for k, s in new.items() if s == 'pending' and base.get(k) == 'passed')
        row('E whole suite, new arm against the base arm',
            f'{len(new)} tests; fail on new only {len(only)}: judges of the old engine\'s changed set (by path) {len(judges)}, internals by assertion (internals-by-assertion.tsv) {len(by_assertion)}, '
            f'internals by the 12-12 00:21 diagnosis of the failing frame {len(by_frame)}, not judged for a member the contract does not carry {len(unjudged)}, behavior the owner decided to change (decided-changes.tsv) {len(decided)}, others {len(rest)}; worker exits {exits}; left pending {pending}',
            'unit and render projects, every test file; the base arm is one run of 12-12 00:21', p, 'pass' if not rest and not exits and not pending else 'FAIL')
        for k in sorted(decided):
            why = next(d[2] for d in decided_rows if d[0] in k[0] and d[1] in k[1])
            print(f'|   decided | {k[0].split("/")[-1]} :: {k[1][-90:]} ({why}) | | | | |')
        fields = {}
        for k in unjudged:
            m = re.search(r'NotOnContract\(([^)]*)\)', messages[k]); fields[m.group(1)] = fields.get(m.group(1), 0) + 1
        for name, count in sorted(fields.items()):
            print(f'|   not judged | {count} tests need `{name}`, which the contract does not carry | | | | |')
        files = {}
        for k in by_frame: files[k[0].split('/')[-1]] = files.get(k[0].split('/')[-1], 0) + 1
        for name, count in sorted(files.items(), key=lambda x: -x[1]):
            print(f'|   by frame | {count} in {name} | | | | |')
        for k in sorted(rest):
            print(f'|   other | {k[0].split("/")[-1]} :: {k[1][-90:]} | | | | |')
    p = f'{out}/{label}-counts.txt'
    text = read(p)
    scope = 'calls per operation, six scenarios at 64, 256, 1,024, against the counts before arrays (mm3); a scenario constant before must be constant now'
    if text is None or 'counts:' not in text:
        row('P calls, no scenario in a worse class than before arrays', 'NOT MEASURED', scope, p, '-')
    else:
        lines = [line for line in text.split('\n') if ': before [' in line]
        moved = [line.split(':')[0] for line in lines if 'WORSE CLASS' in line]
        row('P calls, no scenario in a worse class than before arrays', f'{len(moved)} of {len(lines)} scenarios moved' + (f' ({", ".join(moved)})' if moved else ''), scope, p, 'pass' if 'counts: pass' in text and len(lines) == 6 else 'FAIL')
    p = f'{out}/{label3}-h2h.log'
    text = read(p)
    scope = '18 cells (six scenarios at 64, 256, 1,024), the copy\'s bundle over the bundle before arrays, alternated in one process per cell (h2h.sh)'
    if text is None:
        row('P time head to head, no cell above 1.10 of before arrays', 'NOT MEASURED', scope, p, '-')
    else:
        cells = [c for c in (line.split('\t') for line in text.split('\n')) if len(c) > 5 and c[2] == 'core']
        over = [(float(c[5]), c[0], c[1]) for c in cells if float(c[5]) > 1.10]
        big = '; '.join(f'{c[0]} {float(c[5]):.2f}' for c in cells if c[1] == '1024')
        row('P time head to head, no cell above 1.10 of before arrays', f'{len(over)} of {len(cells)} cells above 1.10; at 1,024: {big}', scope, p, 'pass' if not over and len(cells) == 18 else 'FAIL')
        for r, sc, n in sorted(over, reverse=True): print(f'|   above | {sc} {n}: {r:.3f} | | | | |')
    whole = 'whole settle source, tests excluded'
    checks = (
        ('Q eslint problems', 'eslint.txt', lambda t: len(re.findall(r':\d+:\d+:', t))),
        ('Q functions over 20 branches', 'measure.txt', lambda t: 0 if 'functions over 20 branches: none' in t else len(re.search(r'functions over 20 branches: (.*)', t).group(1).split(';'))),
        ('Q function files over the file budget (one export, two helpers of 8 lines, 100 lines; files holding no function are tables of constants or types)', 'measure.txt',
         lambda t: sum(1 for line in t.split('\n') if line.startswith('!!') and not line.rstrip().endswith('fns='))),
        ('Q duplicated 6-line blocks', 'dupes.txt', lambda t: int(re.search(r'duplicated 6-line windows[^:]*: (\d+)', t).group(1))),
        ('Q import violations', 'imports.txt', lambda t: int(re.search(r'violations (\d+)', t).group(1))),
        ('Q file cycles', 'imports.txt', lambda t: int(re.search(r'file cycles (\d+)', t).group(1))),
        ('Q model citations at a blank line, a code fence or a heading', 'cites.txt', lambda t: int(re.search(r'states no rule (\d+)', t).group(1))),
    )
    for name, pattern, count in checks:
        p = f'{quality}/{pattern}'
        text = read(p)
        if text is None:
            row(name, 'NOT MEASURED', whole, p, '-')
        else:
            value = count(text)
            row(name, str(value), whole, p, 'pass' if value == 0 else 'FAIL')


if __name__ == '__main__':
    main()
