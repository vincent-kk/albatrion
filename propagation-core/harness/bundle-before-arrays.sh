#!/bin/zsh
# Freeze the engine before arrays without measuring it or writing to its source copy.
set -e
H=${0:A:h:h}
B=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge
O=/Users/Vincent/Workspace/albatrion-union-design/step-engine/bundles-fixed/mount-merge/index.mjs
mkdir -p "$H/out/tmp"
export TMPDIR="$H/out/tmp"
export TSX_DISABLE_CACHE=1
cd "$H"
node "$H/harness/bundle-build.mjs" --copy "$B" "$O" || exit 1
node --import tsx "$H/core-m1/p6/checkBundle.mts" "$O" "$B" || exit 1
