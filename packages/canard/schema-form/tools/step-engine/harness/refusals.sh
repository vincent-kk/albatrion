#!/bin/zsh
# Usage: zsh refusals.sh <label>. Use the archived P6 log for that cohort.
set -eu
D=${0:A:h:h}
if (( $# != 1 )) || [[ $1 != [A-Za-z0-9]* || $1 == *[^A-Za-z0-9_-]* ]]; then
  echo 'Usage: refusals.sh <label>' >&2
  exit 2
fi
label=$1
records="$D/out/instrument-$label-whole.jsonl"
if [[ ! -e $records ]]; then
  records="$D/out/instrument-$label-c3.jsonl"
fi
if [[ ! -s $records ]]; then
  echo "Missing or empty router records: $records" >&2
  exit 1
fi
python3 "$D/harness/refusals.py" "$records" "$D/out/$label-refusals.txt"
