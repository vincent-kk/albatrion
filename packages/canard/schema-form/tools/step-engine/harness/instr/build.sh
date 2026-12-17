#!/bin/zsh
# Build Darwin Node-API counters with the headers for the selected Node.
set -eu
source "${0:A:h:h:h}/paths.sh"
if [[ $(uname -s) != Darwin ]]; then
  print -u2 'Retired-instruction checks require Darwin.'
  exit 2
fi
node=$(command -v node)
headers=${STEP_ENGINE_NODE_HEADERS:-${node:A:h:h}/include/node}
if [[ ! -r "$headers/node_api.h" ]]; then
  print -u2 'Set STEP_ENGINE_NODE_HEADERS to the selected Node header directory.'
  exit 2
fi
output=$STEP_TOOL_ROOT/out/native
mkdir -p "$output"
for counter in count cpu; do
  source_file=${0:A:h}/$counter.c
  binary=$output/$counter.node
  [[ -s "$binary" && "$binary" -nt "$source_file" ]] && continue
  temp=$(mktemp "$output/$counter.XXXXXXXX")
  if ! clang -O2 -bundle -undefined dynamic_lookup -I "$headers" "$source_file" -o "$temp"; then
    rm -f "$temp"
    exit 1
  fi
  mv "$temp" "$binary"
done
