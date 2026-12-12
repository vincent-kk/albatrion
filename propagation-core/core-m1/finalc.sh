#!/bin/zsh
# Usage: zsh finalc.sh -- probe C check B: every item differential on the final engine (8 seeds x 300 each), the
# reference's default-readiness corpus and the four defect checks.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
E=$S/engine.ts
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts cread $seed 300 2>&1 | grep -E '^diff-types|^cread|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr.mts $seed 300 reference $E cread 2>&1 | grep -E '^diff-arr|Error' | cut -c1-140; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts wait $seed 300 2>&1 | grep -E '^diff-types|^wait|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
node --import tsx $S/corpus-defaults.mts 2>&1 | grep -E 'corpus|DIFFER|THROW' | cut -c1-120
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-cyc.mts $seed 300 $E gate 2>&1 | grep -E '^diff-cyc|Error' | sed -E 's/sanity=.*byKind/byKind/' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts ifs $seed 300 2>&1 | grep -E '^diff-types|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-cyc.mts $seed 300 $E converge 2>&1 | grep -E '^diff-cyc|Error' | sed -E 's/sanity=.*byKind/byKind/' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts virtual $seed 300 $E gdef nogroupnode 2>&1 | grep -E '^diff-types|gdef|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts local $seed 300 2>&1 | grep -E '^diff-types|^local|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
for mode in presence union; do for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts $mode $seed 300 $E extras 2>&1 | grep -E '^diff-types|^extras|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done; done
for w in a b c d; do node --import tsx $S/defects.mts $w 2>&1 | grep -E '^defect|Error' | cut -c1-200; done
