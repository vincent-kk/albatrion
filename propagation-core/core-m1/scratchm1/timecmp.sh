#!/bin/zsh
# Usage: zsh timecmp.sh <before.log> <after.log> -- core median ms per cell (column 5 of rund6b.sh's lines), after/before.
paste <(grep -v DONE $1) <(grep -v DONE $2) | awk -F'\t' '{ printf "%s %s before %s after %s ratio %.3f\n", $1, $2, $5, $14, $14/$5 }'
