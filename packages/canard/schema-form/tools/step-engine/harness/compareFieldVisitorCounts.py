"""Fail when a previously width-independent function visits more fields as the form grows."""

import json
from pathlib import Path
import sys


SCENARIOS = ("commit", "leaf-write", "object-write", "context-change", "subtree-reset", "load-defaults")
WIDTHS = [64, 256, 1024]
ABSENT = [0, 0, 0]


def read_counts(path, scenario):
    """Load the precise call rows for one contract-path scenario."""
    with path.open() as stream:
        data = json.load(stream)
    rows = data["rows"]
    if data["scenario"] != scenario or data["sizes"] != WIDTHS or not rows:
        raise ValueError(f"Missing or mismatched scenario or widths in {path}")
    for function, counts in rows.items():
        if len(counts) != len(WIDTHS) or not all(type(count) is int and count >= 0 for count in counts):
            raise ValueError(f"Invalid counts of {function} in {path}")
    return rows


def grows(counts):
    """Return true if any increase in width increases this function's calls."""
    return any(left < right for left, right in zip(counts, counts[1:]))


def main(output, records, label):
    """Compare the same six scenarios against the immediate predecessor."""
    failed = False
    for scenario in SCENARIOS:
        previous = read_counts(records / f"{label}-counts-{scenario}.json", scenario)
        current = read_counts(output / f"{scenario}.json", scenario)
        for function, counts in sorted(current.items()):
            earlier = previous.get(function, ABSENT)
            if grows(counts) and not grows(earlier):
                print(f"{scenario}: new per-field visitor {function} (base {earlier}, current {counts})")
                failed = True
    if not failed:
        print("No new per-field visitors in six scenarios at widths 64, 256 and 1024")
    return int(failed)


if __name__ == "__main__":
    output, records, label = sys.argv[1:]
    raise SystemExit(main(Path(output), Path(records), label))
