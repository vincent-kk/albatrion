"""usage: python3 -I notJudged.py <package dir> <light list> <judged out> <not-judged out>

A test file is not judged when its import closure inside the package holds a vi.mock or vi.doMock
whose target is a module of the package: the twin graph escapes that mock, so kept and cold would
run different code."""
import os
import re
import sys

package, light, judged_out, skipped_out = sys.argv[1:5]
source = os.path.join(package, 'src')
MOCK = re.compile(r"vi\.(?:do)?[mM]ock\(\s*['\"]([^'\"]+)['\"]")
IMPORT = re.compile(r"(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)['\"]([^'\"]+)['\"]")
cache = {}


def resolve(spec, importer):
    spec = spec.split('?')[0]
    if spec.startswith('@/schema-form'):
        base = os.path.join(source, spec[len('@/schema-form'):].lstrip('/'))
    elif spec.startswith('.'):
        base = os.path.normpath(os.path.join(os.path.dirname(importer), spec))
    else:
        return None
    for candidate in (base, base + '.ts', base + '.tsx', os.path.join(base, 'index.ts'), os.path.join(base, 'index.tsx')):
        if os.path.isfile(candidate) and candidate.startswith(package):
            return candidate
    return None


def mocks_in(path):
    """The package-module mock targets in one file, as (file, spec) pairs."""
    text = open(path, encoding='utf8').read()
    found = [(path, spec) for spec in MOCK.findall(text) if resolve(spec, path)]
    imports = [resolve(spec, path) for spec in IMPORT.findall(text)]
    return found, [item for item in imports if item]


def closure_mocks(path):
    seen, stack, found = set(), [path], []
    while stack:
        current = stack.pop()
        if current in seen:
            continue
        seen.add(current)
        if current not in cache:
            cache[current] = mocks_in(current)
        own, imports = cache[current]
        found += own
        stack += imports
    return found


judged, skipped = [], []
for line in open(light):
    relative = line.strip()
    if not relative:
        continue
    found = closure_mocks(os.path.join(package, relative))
    if found:
        skipped.append(f"{relative}\t{os.path.relpath(found[0][0], package)} mocks {found[0][1]}")
    else:
        judged.append(relative)
open(judged_out, 'w').write(''.join(f'{item}\n' for item in judged))
open(skipped_out, 'w').write(''.join(f'{item}\n' for item in skipped))
print(f'judged {len(judged)}, not judged {len(skipped)}')
