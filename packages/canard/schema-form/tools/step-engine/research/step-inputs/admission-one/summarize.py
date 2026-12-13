from collections import Counter, defaultdict
from pathlib import Path
import csv
import json
import sys

root = Path(__file__).resolve().parent
baseline = Path(sys.argv[1])
logs = root / "logs"
modes = ["P", "G", "I", "IR", "R", "GI", "GR", "GIR"]

def records(path):
    return [json.loads(line) for line in path.read_text().split("\n") if line]

def clean(name):
    return name.removeprefix("contract:") if isinstance(name, str) else name

def table(name, headings, rows):
    with (root / name).open("w") as file:
        writer = csv.writer(file, delimiter="\t", lineterminator="\n")
        writer.writerow(headings)
        writer.writerows(rows)

def route(entry):
    return clean(entry.get("feature", "served"))

base_judge = json.loads((baseline / "out/br8-gates.json").read_text())
probe_judge = json.loads((root / "copy/out/one-gates.json").read_text())
old_scenes = base_judge["routes"]["scenes"]
new_scenes = probe_judge["routes"]["scenes"]
same = lambda a, b: (a["family"], a["id"]) == (b["family"], b["id"])
assert len(old_scenes) == len(new_scenes) and all(same(a,b) for a,b in zip(old_scenes,new_scenes))
valid = ["judge", "probe-tests", "probe-supplement", "witnesses-v2", "contract-cells-v3", "gb"]
all_data = {name:records(logs / f"{name}-matrix.jsonl") for name in valid}
assert len(all_data["judge"]) == len(old_scenes)
for row, old, new in zip(all_data["judge"], old_scenes, new_scenes):
    assert row["baseline"] == route(old) and clean(row["route"]) == route(new), (old, new, row)
    row["scene"] = f'{old["family"]}/{old["id"]}'
    row["source"] = "judge"

for name, data in all_data.items():
    for number, row in enumerate(data, 1):
        row["evidence"] = f'logs/{name}-matrix.jsonl:{number}'
        row["source"] = name

test_rows = all_data["probe-tests"]
test_baseline = records(logs / "base-tests-matrix.jsonl")
def fingerprint(row):
    return row.get("file", ""), row.get("test", ""), json.dumps(row["schema"], sort_keys=True)
assert Counter(map(fingerprint,test_rows)) == Counter(map(fingerprint,test_baseline))
assert all(clean(r["route"]) == r.get("baseline", "") for r in test_baseline if not r.get("outside"))
judge_diffs = [r for r in all_data["judge"] if clean(r["route"]) != r["baseline"]]
test_diffs = [r for r in test_rows if not r.get("outside") and clean(r["route"]) != r["baseline"]]
report = []
for set_name, data in all_data.items():
    valid_rows = [r for r in data if "cells" in r and not r.get("outside")]
    delta = Counter((r["baseline"],clean(r["route"])) for r in valid_rows if r["baseline"] != clean(r["route"]))
    report.append((set_name, len(data), len(valid_rows), dict(delta)))
print(*report, sep="\n")

def classify(r):
    old, one, f = r["baseline"], clean(r["route"]), r["flags"]
    if f["hasGate"] and f["hasRecursiveReference"] and not f["hasInjection"]:
        if one.startswith("old:compileError"): return "recursive gate prerequisites exhausted compiler stack"
        return "removed recursive exclusion" if one == "served" else "recursive exclusion unmasked local refusal"
    if f["hasGate"] and f["hasInjection"]:
        return "removed gate/injection exclusion" if one == "served" else "gate/injection exclusion unmasked local refusal"
    if f["hasGate"] and one == "loop":
        return "gated ranking refusal was masked by ordinary first name"
    if f["hasGate"] and f["hasReference"]:
        return "reference-capability union on gated form"
    if f["hasGate"] and old == "served" and r["cells"]["P"] == "served":
        return "ordinary success short circuit removed"
    if f["hasGate"] and r["cells"]["P"] == old:
        return "gated field/rule refusal was masked by ordinary first name"
    if f["hasReference"]:
        return "reference-capability union changed an ordinary/refusal precedence"
    if f["hasInjection"]:
        return "injection-capability union changed an ordinary/refusal precedence"
    return "ordinary always selected; inspect raw cells"

table("route-delta.tsv", ["Source","Form","Old","New","Cause","Raw witness"], (
    (r["source"],r.get("scene") or r.get("test"),r["baseline"],clean(r["route"]),classify(r),r["evidence"])
    for data in all_data.values() for r in data
    if "cells" in r and not r.get("outside") and clean(r["route"]) != r["baseline"]
))
base = {(e["family"],e["id"],e["i"]):e for e in base_judge["evidence"]}
probe = {(e["family"],e["id"],e["i"]):e for e in probe_judge["evidence"]}
table("judge-endpoint-delta.tsv",["Family","Scene","Operation index","Before labels","After labels","Before observation","After observation"], (
    (key[0],key[1],key[2],json.dumps(x.get("labels")),json.dumps(y.get("labels")),json.dumps(x.get("values")),json.dumps(y.get("values")))
    for key in sorted(base.keys() | probe.keys())
    if (x := base.get(key,{})) != (y := probe.get(key,{}))
))

samples = defaultdict(list)
signatures = defaultdict(list)
mask = set()
mode_exception = []
for data in all_data.values():
    for r in data:
        if "cells" not in r:
            mode_exception.append(r["evidence"])
            continue
        if r.get("outside"):
            continue
        vector = tuple(r["cells"][m] for m in modes)
        labels = (set(vector) | {r["baseline"], clean(r["route"])}) - {"served"}
        for label in labels:
            samples[label].append(r)
            signatures[label,vector].append(r)
            if "served" in vector and label in vector:
                mask.add(label)

archived_names = {f.removeprefix("contract:") for log in ["instrument-br8-whole.jsonl","instrument-br8-c3.jsonl"]
    for r in records(baseline / "out" / log) if r["kind"]=="test"
    for f in r["features"] if f.startswith("contract:")}
print("Archive labels missing from mode runs:", sorted(archived_names - samples.keys()))
print("Mode exceptions:", mode_exception)
print("Both served/refused for same form:", sorted(mask))

def rep_key(r):
    return not r["source"].startswith("witnesses"), len(json.dumps(r["schema"])), r["evidence"]

def label_row(label):
    rows = samples[label]
    counts = [{"served":0,"same":0,"other":0} for _ in modes]
    for r in rows:
        for c,m in zip(counts,modes):
            v = r["cells"][m]
            c["served" if v == "served" else "same" if v == label else "other"] += 1
    return [label,len(rows),*[f'{c["served"]}/{c["same"]}/{c["other"]}' for c in counts], label in mask,
            min(rows,key=rep_key)["evidence"]]

table("matrix-summary.tsv",["Refusal","Rows",*(m+" served/same-name/other" for m in modes),"Same form splits","Example"],
      [label_row(label) for label in sorted(set(samples) | archived_names) if label in samples])
table("matrix-vectors.tsv",["Refusal","Forms",*modes,"Representative","Form/test","Serialized authored schema"],
      [(label,len(rows),*vector,(rep := min(rows,key=rep_key))["evidence"],rep.get("scene") or rep.get("test"),json.dumps(rep["schema"],ensure_ascii=False))
       for (label,vector),rows in sorted(signatures.items())])
table("split-cells.tsv",["Name","Refusing modes","Serving modes","Witness","Form"],
      [(label,",".join(m for m,v in zip(modes,vector) if v==label),",".join(m for m,v in zip(modes,vector) if v=="served"),
        (rep := min(rows,key=rep_key))["evidence"], rep.get("scene") or rep.get("test"))
       for (label,vector),rows in sorted(signatures.items()) if label in vector and "served" in vector])
