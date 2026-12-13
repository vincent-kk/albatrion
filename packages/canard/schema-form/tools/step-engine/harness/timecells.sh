#!/bin/zsh
# Boundary time cells, after every tier-2 process has ended and alone on the machine: five fast cells against the
# earlier-engine bundle (rund.sh bundle, 5 rounds). Exits 1 when a cell's ratio is worse by more than 10 percent than
# the bundle of the copy before arrays (out/mm3b-time.log, measured from bundles-fixed/mount-merge), so a slowdown stops at the merge that brings it.
# Usage: zsh timecells.sh <label>   Records: out/<label>-cells.log, out/<label>-cells.txt
source "${0:A:h:h}/paths.sh"
H="$STEP_TOOL_ROOT"
L=${1:?Specify a run label}
mkdir -p "$H/out"
baseline=$(step_baseline STEP_ENGINE_BEFORE_ARRAYS_TIME) || exit $?
V=$H/out/$L-cells.txt
: > $V
zsh $H/harness/ownCopy.sh $H >> $V 2>&1 || { echo "FAIL: the copy runs scripts of another copy; nothing was measured" >> $V; cat $V; exit 1; }
zsh $H/harness/bundle.sh "$L" > $H/out/$L-bundle.log 2>&1 || { cat $H/out/$L-bundle.log; exit 1; }
uptime >> $V
zsh $H/harness/rund.sh bundle 5 $H/out/bundle-$L/index.mjs commit=64 commit=256 leaf-write=64 context-change=1024 load-defaults=64 > $H/out/$L-cells.log 2>&1 || exit 1
uptime >> $V
python3 - $H/out/$L-cells.log "$baseline" >> $V <<'PY'
import sys
def cells(path):
    return {(c[0], c[1]): float(c[5]) for c in (line.split('\t') for line in open(path).read().split('\n')) if len(c) > 5 and c[2] == 'core'}
now, then = cells(sys.argv[1]), cells(sys.argv[2])
wanted = [('commit', '64'), ('commit', '256'), ('leaf-write', '64'), ('context-change', '1024'), ('load-defaults', '64')]
bad = 0
for k in wanted:
    if k not in now or k not in then:
        print(f'NOT MEASURED {k[0]} {k[1]}'); bad += 1; continue
    r = now[k] / then[k]
    verdict = 'WORSE' if r > 1.10 else 'ok'
    bad += r > 1.10
    print(f'{verdict} {k[0]} {k[1]}: {then[k]:.3f} to {now[k]:.3f} ({(r - 1) * 100:+.1f} percent)')
print('timecells: pass' if not bad else f'timecells: FAIL ({bad} cells)')
sys.exit(1 if bad else 0)
PY
r=$?
cat $V
exit $r
