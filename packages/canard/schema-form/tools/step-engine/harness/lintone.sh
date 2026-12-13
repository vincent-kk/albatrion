#!/bin/zsh
# Use the product flat config with each candidate's virtual source path.
set -eu
source "${0:A:h:h}/paths.sh"
copy=${1:?Usage: lintone.sh <copy-root> <file>}
input=${2:?Specify a candidate file}
copy=${copy:A}
input=${input:A}
cd "$STEP_PACKAGE_ROOT"
node "$STEP_REPO_ROOT/node_modules/eslint/bin/eslint.js" --config eslint.config.js \
  --rule 'import/no-unresolved: off' --format "$STEP_TOOL_ROOT/harness/eslint-unix.mjs" \
  --stdin --stdin-filename "src/core/engine/${input#$copy/}" < "$input"
