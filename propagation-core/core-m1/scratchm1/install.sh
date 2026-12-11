#!/bin/zsh
# Usage: zsh install.sh <code|final> -- installs the split from the scratchpad into core-m1: propagation/, schema/,
# the harness engine.ts and the three edge files. The pre-split engine.ts and edge files are kept in scratchm1/before/.
W=/private/tmp/claude-501/-Users-Vincent-Workspace-albatrion/b5781004-ec7c-4a1e-8b24-8f294a15778d/scratchpad
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
B=$S/scratchm1/before
if [[ ! -d $B ]]; then
  mkdir -p $B/p5/replaced
  cp $S/engine.ts $B/engine.ts
  cp $S/p5/entries.mts $S/p5/compileBlueprint.mts $B/p5/
  cp $S/p5/replaced/compareDeliveryEmissions.mts $B/p5/replaced/
fi
rm -rf $S/propagation $S/schema
cp -R $W/$1/propagation $W/$1/schema $S/
cp $W/$1/engine.ts $S/engine.ts
cp $W/hand/p5/entries.mts $W/hand/p5/compileBlueprint.mts $S/p5/
cp $W/hand/p5/replaced/compareDeliveryEmissions.mts $S/p5/replaced/
echo installed $1
