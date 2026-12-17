"""Check the standing ratios and the reproduction of the shared-isolate split."""

import json
import sys
from pathlib import Path

out = Path(sys.argv[1])
baseline = Path(sys.argv[2])
rows = [json.loads((out / f"jc3-isolated-{run:02d}-instr/leaf-write=256.json").read_text()) for run in range(1, 11)]
for arm in ("current", "other"):
    values = [row[arm]["instructions"] for row in rows]
    print(arm, "isolated", min(values), max(values))
    assert max(values) / min(values) <= 1.01
ratios = [row["ratios"]["instructions"] for row in rows]
print("isolated ratios", *(f"{ratio:.6f}" for ratio in ratios))
assert all(0.99 <= ratio <= 1.01 for ratio in ratios)

for line in baseline.read_text().splitlines():
    fields = line.split()
    if len(fields) < 5 or fields[1] != "instructions/op" or fields[0].startswith("leaf-write="):
        continue
    cell = fields[0]
    row = json.loads((out / f"jc3-isolated-01-instr/{cell}.json").read_text())
    before = float(fields[4])
    after = row["ratios"]["instructions"]
    print(cell, f"recorded={before:.4f} isolated={after:.4f}")
    assert 0.99 <= after / before <= 1.01

mutation = [json.loads(path.read_text()) for path in sorted((out / "jc3-shared-instr").glob("run-*.json"))]
assert len(mutation) == 10
for arm in ("current", "other"):
    values = [row[arm]["instructions"] for row in mutation]
    print(arm, "shared", "high", sum(value >= 1_350_000 for value in values),
          "low", sum(value < 1_350_000 for value in values),
          "values", *(round(value) for value in values))
assert any(row["current"]["instructions"] >= 1_350_000 > row["other"]["instructions"] for row in mutation)
print("JC3 proof pass")
