#!/bin/zsh
# Payment 1, C6 (1): the package's eslint config on each added file, read through stdin under its repository path
# (eslint's flat config ignores files outside the package's base path). import/no-unresolved is off because the
# virtual path's neighbours do not exist in the worktree; every other rule of the config applies.
V=/Users/Vincent/Workspace/albatrion-worktrees/verify
P=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge
cd $V/packages/canard/schema-form
for f in $(zsh $P/harness/newFiles.sh); do
  rel=src/core/engine/${f#$P/}
  node $V/node_modules/eslint/bin/eslint.js --config eslint.config.js --rule 'import/no-unresolved: off' --format unix --stdin --stdin-filename $rel < $f
done
