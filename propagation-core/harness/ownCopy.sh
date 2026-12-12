#!/bin/zsh
# Usage: zsh ownCopy.sh <copy dir>  -- exits 1 when a script of the copy names another copy of the work.
# A boundary run judges the copy it is started in; a script that imports another copy's engine judges that copy.
# Allowed: the fixed product/before-array bundles, the source named only by bundle-before-arrays.sh, and core-m1/scratch4,
# which compare with the older probe on purpose and are run by no boundary script; out-fill/full.sh is the record of how
# the reference logs were made in fill-1.
C=${1%/}
own=${C:t}
found=$(grep -rnIoE "step-engine/[A-Za-z0-9_-]+" $C --include='*.sh' --include='*.mts' --include='*.ts' --include='*.mjs' --include='*.tsx' --include='tsconfig*.json' --exclude-dir=node_modules 2>/dev/null | grep -v "step-engine/$own\$" | grep -v "/harness/ownCopy.sh:" | grep -v "/out-fill/full.sh:[0-9]*:step-engine/fill-1" | grep -vE "step-engine/(ratio-1210|stage6|bundles-fixed)\$" | grep -vE "/harness/bundle-before-arrays.sh:[0-9]+:step-engine/mount-merge\$" | grep -vE "/core-m1/scratch4/[^:]*:[0-9]+:step-engine/probe-core-4\$")
if [ -n "$found" ]; then
  echo "ownCopy: FAIL: scripts of $own name another copy:"
  echo "$found" | awk -F: '{print $1 ": " $3}' | sort | uniq -c | head -40
  exit 1
fi
echo "ownCopy: pass ($own)"
