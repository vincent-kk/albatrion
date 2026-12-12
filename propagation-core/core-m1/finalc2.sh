#!/bin/zsh
# Usage: zsh finalc2.sh -- probe C2 check B on the final engine: each item's differential (8 seeds x 300), the
# reference's default-readiness corpus and the reduced cases of items 1, 3, 4, 6, 7, 8.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
E=$S/engine.ts
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr.mts $seed 300 reference $E xloop 2>&1 | grep -E '^diff-arr|Error' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts ifs $seed 300 2>&1 | grep -E '^diff-types|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-tuple.mts $seed 300 2>&1 | grep -E '^diff-tuple|Error' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts wait $seed 300 2>&1 | grep -E '^diff-types|^wait|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done
node --import tsx $S/corpus-defaults.mts 2>&1 | grep -E 'corpus|DIFFER|THROW' | cut -c1-160
for flag in gdef gder; do for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts virtual $seed 300 $E $flag 2>&1 | grep -E '^diff-types|^virtual gdef|Error' | sed -E 's/readingTypes=[^ ]* //' | cut -c1-200; done; done
for mode in '' converge; do for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-cyc.mts $seed 300 $E $mode 2>&1 | grep -E '^diff-cyc|Error' | sed -E 's/sanity=.*byKind/byKind/' | cut -c1-200; done; done
for seed in 1 2 3 4 5 6 7 8 9 10 11 12; do node --import tsx $S/diff-inj.mts $seed 300 $E cycle 2>&1 | grep -E '^diff-inj|Error' | sed -E 's/ rules=.*//' | cut -c1-200; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-bare.mts $seed 300 2>&1 | grep -E '^diff-bare|Error' | cut -c1-200; done
for f in xloop xloop2 shared-holder tuple-red group inj-budget bare; do echo "== $f"; node --import tsx $S/scratchc2/$f.mts 2>&1 | cut -c1-240; done
