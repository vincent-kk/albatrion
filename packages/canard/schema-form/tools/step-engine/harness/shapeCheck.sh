#!/bin/zsh
# Confirm receiver maps without retaining objects that would pin those maps.
source "${0:A:h:h}/paths.sh"
set -eu
D=${0:A:h:h}
O=${1:?Usage: shapeCheck.sh <output dir> [prebuilt bundle]}
mkdir -p "$O"
O=${O:A}
export TSX_DISABLE_CACHE=1
export TSX_TSCONFIG_PATH="$STEP_PACKAGE_ROOT/tsconfig.json"
node24=$(command -v node)
cd "$STEP_PACKAGE_ROOT"
bundle=${2:-$O/shape-raw.mjs}
if (( $# == 1 )); then
  node "$D/harness/bundle-build.mjs" --copy "$D" "$bundle"
fi
# Addresses identify maps only while collection leaves them in place.
"$node24" --no-compact --allow-natives-syntax --expose-gc --import tsx "$D/harness/shapeCheck.mts" "$bundle" "$O" > "$O/maps.log" 2>&1
python3 -c '
import re, sys
from collections import Counter, defaultdict
text = open(sys.argv[1]).read()
events = re.findall(r"^MAP (state-allocation|state|scope|reading)\s*\nDebugPrint:[\s\S]*?^ - map: (0x[0-9a-f]+)", text, re.M)
totals, maps = Counter(), defaultdict(set)
for kind, address in events:
    totals[kind] += 1
    maps["state" if kind == "state-allocation" else kind].add(address)
print("samples", dict(totals), "distinct maps", {kind: len(values) for kind, values in maps.items()})
assert all(totals[kind] == 40 for kind in ("state-allocation", "state", "scope"))
assert totals["reading"] >= 40
assert all(len(values) == 1 for values in maps.values())
' "$O/maps.log"
