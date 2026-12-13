"""usage: python3 -I summarize.py <directory> <label> <baseline json> <commit> [create]

The Solve twin's judgment: counts per class and per file, the candidate records, and a comparison of
the "mocked" records (files whose import closure mocks a package module) with a baseline of their
per-file count and hash. The last line is PASS or FAIL."""
import collections
import hashlib
import json
import os
import re
import sys

OUT, L, BASELINE, COMMIT = sys.argv[1:5]
CREATE = len(sys.argv) > 5 and sys.argv[5] == 'create'
# A failure that only the probe causes is "count" when its message asserts a number of calls, a call
# log, a journal or record count, or a spy on sources; anything else is "value".
COUNT = re.compile(
    r'called \d+ times|toHaveBeenCalled|\bcalls?\b|evaluat|journal|sourceReads|solves:|layouts|visits'
    r'|computed|count|reads:|\bruns\b|invocations|flagHosts|gate calls|STACK_TRACE_ERROR', re.I)


def failing(path):
    data = json.load(open(path))
    failed = {}
    for result in data['testResults']:
        name = result['name'].split('/schema-form/')[-1]
        if result['status'] == 'failed' and not result['assertionResults']:
            failed[(name, '(file failed)')] = result.get('message', '')
        for test in result['assertionResults']:
            if test['status'] == 'failed':
                failed[(name, test['fullName'])] = ' '.join(test.get('failureMessages') or [])
    return data, failed


print('times:', ' | '.join(line for line in open(f'{OUT}/{L}-times.txt').read().split('\n') if line))
mocked_files = {line.split('\t')[0] for line in open(f'{OUT}/{L}-notjudged.txt') if line.strip()}
twin_data, twin = failing(f'{OUT}/{L}-twin.json')
print(f'probe run: {len(twin_data["testResults"])} files, {twin_data["numTotalTests"]} tests, {len(twin)} failing')
if os.path.exists(f'{OUT}/{L}-base.json') and os.path.getmtime(f'{OUT}/{L}-base.json') >= os.path.getmtime(f'{OUT}/{L}-times.txt'):
    base_data, base = failing(f'{OUT}/{L}-base.json')
    only = {key: message for key, message in twin.items() if key not in base}
    print(f'base run: {len(base_data["testResults"])} files, {len(base)} failing; only with the probe {len(only)},'
          f' only without it {len([key for key in base if key not in twin])}')
    classes = {key: ('count' if COUNT.search(message[:2000]) else 'value') for key, message in only.items()}
    print('  class count:', sum(c == 'count' for c in classes.values()), '| class value:', sum(c == 'value' for c in classes.values()))
    for key, kind in sorted(classes.items()):
        if kind == 'value':
            print('  VALUE', key[0], '::', key[1][:120], '::', re.sub(r'\s+', ' ', only[key])[:300])

per_class = collections.Counter()
per_file = collections.defaultdict(collections.Counter)
totals = collections.Counter()
candidates = []
mocked = collections.defaultdict(list)
for line in open(f'{OUT}/{L}-twin.jsonl'):
    record = json.loads(line)
    test = (record.get('test') or '?').split('/schema-form/')[-1]
    if record['kind'] == 'stats':
        totals['Solves compared'] += record['solves']
        totals['files judged'] += 1
        totals['probe errors'] += record['probeErrors']
        continue
    kind = record.get('class', record['kind'])
    if kind == 'candidate' and test in mocked_files:
        kind = 'mocked'
    per_class[kind] += 1
    per_file[kind][test] += 1
    if kind == 'candidate' or record['kind'] != 'difference':
        candidates.append(record)
    if kind == 'mocked':
        mocked[test].append(json.dumps([test, record['pointer'], record['fact'], record['kept'], record['cold']]))
print('totals:', dict(totals))
print('records per class:', dict(per_class))
for kind, files in sorted(per_file.items()):
    print(f'  {kind}:')
    for test, count in files.most_common():
        print(f'    {count:6d} {test}')
print(f'files mocking a package module: {len(mocked_files)}')
current = {test: {'count': len(rows), 'hash': hashlib.sha256('\n'.join(sorted(rows)).encode()).hexdigest()}
           for test, rows in sorted(mocked.items())}
if CREATE:
    json.dump({'commit': COMMIT, 'files': current}, open(BASELINE, 'w'), indent=2)
    print(f'baseline written: {BASELINE}')
baseline = json.load(open(BASELINE))['files'] if os.path.exists(BASELINE) else None
differing = sorted(test for test in set(current) | set(baseline or {}) if baseline is None or current.get(test) != baseline.get(test))
for test, value in current.items():
    print(f'  mocked {value["count"]:6d} {value["hash"][:16]} {test}')
if candidates or differing:
    print(f'FAIL candidate or probe-error records {len(candidates)}; files whose mocked records differ from the baseline: {len(differing)}')
    for record in candidates[:200]:
        print('  ', (record.get('test') or '?').split('/schema-form/')[-1], '|', record.get('operation', '')[-120:], '|',
              record.get('pointer'), record.get('fact'), '| kept', str(record.get('kept'))[:160], '| cold', str(record.get('cold'))[:160],
              record.get('message', '')[:200])
    for test in differing:
        print('   mocked differs:', test, (baseline or {}).get(test), current.get(test))
else:
    print(f'PASS candidate 0; mocked records of {len(current)} files equal the baseline')
