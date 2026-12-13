"""Summarize first refusals from p6/setup and the router's root attachments."""
from collections import Counter
import json
from pathlib import Path
import sys


def summarize(records):
    tests = {}
    roots = Counter()
    with records.open() as stream:
        for line in stream:
            event = json.loads(line)
            if event["kind"] == "root" and event["feature"]:
                roots[event["feature"]] += 1
            elif event["kind"] == "test":
                tests[event["file"], event["name"]] = set(event["features"])

    if not tests:
        raise ValueError(f"No completed test records in {records.name}")

    carried, exclusive = Counter(), Counter()
    for names in tests.values():
        carried.update(names)
        if len(names) == 1:
            exclusive.update(names)
    gate = "contract:gate"
    return [
        f"Records: {records.name} (last test record per file and full test name)",
        "Refusal\tTests with label\tTests with only label\tForm instances",
        *(f"{name}\t{carried[name]}\t{exclusive[name]}\t{roots[name]}"
          for name in sorted(roots.keys() | carried.keys())),
        f"Distinct tests with any refusal\t{sum(bool(names) for names in tests.values())}",
        f"Distinct tests with a non-gate refusal\t{sum(bool(names - {gate}) for names in tests.values())}",
        f"Distinct tests with no refusal\t{sum(not names for names in tests.values())}",
    ]


records, output = map(Path, sys.argv[1:])
table = "\n".join(summarize(records)) + "\n"
output.write_text(table)
print(table, end="")
