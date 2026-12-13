"""Usage: python3 counts_diff.py <label> [--functions]

Compares <copy>/out/<label>-counts-<scenario>.json (calls per operation at 64, 256, 1,024 fields) with the counts
measured before arrays (mount-merge/out/mm3-counts-<scenario>.json). Prints each scenario's totals and class (constant
or grows with the form); with --functions also every function whose calls now grow where they did not, or grow by
more than 20 percent at 1,024. Exits 1 when a scenario that was constant now grows, or a file is missing.
"""
import json
import os
from pathlib import Path
import subprocess
import sys

SCENE_PREFIX = 'mm3-counts-'
SCENARIOS = ('commit', 'leaf-write', 'object-write', 'context-change', 'subtree-reset', 'load-defaults')


def grows(v):
    return v[0] != v[2]


def main() -> int:
    copy, label = str(Path(__file__).resolve().parents[1]), sys.argv[1]
    functions = '--functions' in sys.argv
    resolver = Path(__file__).resolve().parents[1] / 'paths.mjs'
    baseline = subprocess.run(
        ['node', str(resolver), '--baseline', 'STEP_ENGINE_BEFORE_ARRAYS_COUNTS'],
        stdout=subprocess.PIPE, text=True,
    )
    if baseline.returncode:
        return baseline.returncode
    before = Path(baseline.stdout.strip())
    bad = 0
    for sc in SCENARIOS:
        path = f'{copy}/out/{label}-counts-{sc}.json'
        if not os.path.exists(path):
            print(f'{sc}: NOT MEASURED ({os.path.basename(path)} missing)')
            bad += 1
            continue
        a, b = json.load(open(before / f'{SCENE_PREFIX}{sc}.json'))['rows'], json.load(open(path))['rows']
        ta = [sum(v[i] for v in a.values()) for i in range(3)]
        tb = [sum(v[i] for v in b.values()) for i in range(3)]
        moved = grows(tb) and not grows(ta)
        bad += moved
        print(f'{sc}: before {ta} ({"grows" if grows(ta) else "constant"}), now {tb} ({"grows" if grows(tb) else "constant"}), at 1,024 {tb[2] / ta[2]:.2f} times{"  WORSE CLASS" if moved else ""}')
        if functions:
            for k in sorted(set(a) | set(b)):
                va, vb = a.get(k), b.get(k)
                if vb and grows(vb) and (not va or not grows(va) or vb[2] > va[2] * 1.2):
                    print(f'    {k}: {va} -> {vb}')
    print('counts: pass' if not bad else f'counts: FAIL ({bad})')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
