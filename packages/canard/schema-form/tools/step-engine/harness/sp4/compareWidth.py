"""Assert the three-width function counts and retired-instruction bounds."""

import json
import statistics
import sys
from pathlib import Path

output = Path(sys.argv[1])
counts = json.loads((output / "counts.json").read_text())
instructions = json.loads((output / "instructions.json").read_text())
widths = (64, 256, 1024)
means = {cell: statistics.mean(samples) for cell, samples in instructions.items()}

def increase(operation):
    return means[f"{operation}=1024"] - means[f"{operation}=64"]

leaf = increase("leaf-write")
print("widths", widths)
print("leaf-write", *(round(means[f"leaf-write={width}"]) for width in widths))
failures = []
assert leaf > 0
for operation, writes in (("gate", 2), ("oneOf", 1)):
    arms = [counts[f"{operation}={width}"]["calls"] for width in widths]
    assert all(any("createPropagationEngine.ts:" in key and key.startswith("operate@") for key in arm) for arm in arms)
    for function in sorted(set().union(*arms)):
        row = [arm.get(function, 0) for arm in arms]
        if row[0] < row[1] or row[1] < row[2]:
            failures.append(f"{operation} {function} {row}")
    change = increase(operation)
    limit = leaf * writes * 1.10
    print(operation, *(round(means[f"{operation}={width}"]) for width in widths),
          f"increase={change:.0f} limit={limit:.0f} relative={change / (writes * leaf):.4f}")
    if change > limit:
        failures.append(f"{operation} instruction increase {change:.0f} exceeds {limit:.0f}")
if failures:
    sys.exit("\n".join(failures))
