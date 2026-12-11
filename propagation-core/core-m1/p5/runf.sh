#!/bin/zsh
# Usage: zsh runf.sh <tag> <scenario> <sizes> <ops> [earlier] -- probe 5c item 1: prof-g.mts per size, core arm, and
# the earlier bundle when the fifth argument is "earlier". One process at a time.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
EARLIER=/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for n in ${(s:,:)3}; do
  node --expose-gc --import tsx --import $D/p5/register.mjs $D/p5/prof-g.mts $2 $n $4 $D/out5/f-$1-core-$2-$n.json > $D/out5/f-$1-core-$2-$n.log 2>&1
  if [[ $5 == earlier ]]; then
    node --expose-gc --import tsx --import $D/p5/register.mjs $D/p5/prof-g.mts $2 $n $4 $D/out5/f-$1-earlier-$2-$n.json $EARLIER > $D/out5/f-$1-earlier-$2-$n.log 2>&1
  fi
done
echo DONE
