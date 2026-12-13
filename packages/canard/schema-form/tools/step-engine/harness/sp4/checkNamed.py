"""Run class GA files and compare their test cases and the pinned refusal cohort."""

from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

COPY = Path(__file__).resolve().parents[2]
VERIFY = (Path(__file__).resolve().parent / '../../../../../../..').resolve()
PACKAGE = VERIFY / "packages/canard/schema-form"
if len(sys.argv) not in (2, 3) or sys.argv[1] not in ("class", "refusals"):
    sys.exit("Usage: checkNamed.py <class|refusals> [baseline-copy]")
if len(sys.argv) == 3:
    BASE = Path(sys.argv[2]).resolve()
else:
    result = subprocess.run(
        ["node", str(COPY / "paths.mjs"), "--baseline", "STEP_ENGINE_BR9"],
        stdout=subprocess.PIPE, text=True,
    )
    if result.returncode:
        sys.exit(result.returncode)
    BASE = Path(result.stdout.strip())
BASE_LABEL = BASE.name.removeprefix("gates-")
OUT = COPY / "out/sp4-named"
TEST = re.compile(r"\.(test|spec)\.[cm]?[jt]sx?$")
CLASS = re.compile(r"gate|selection|oneof|output|projection|identity|publish|inactive", re.I)
GROUP = re.compile(r"\.(workload|scaling|limits)\.(test|spec)\.")


def run_batch(job):
    """Run explicit paths with the repository group selected before Vite loads."""
    label, source, group, paths = job
    prefix = OUT / label
    tmp = OUT / "tmp" / label
    tmp.mkdir(parents=True, exist_ok=True)
    route_file = prefix.with_suffix(".routes")
    route_file.write_text("")
    env = {**os.environ, "BR9_ARM": "new", "BR9_ENGINE_ROOT": str(source),
           "BR9_TEST_GROUP": group, "BR9_ROUTE_LOG": str(route_file), "TMPDIR": str(tmp)}
    command = ["node", str(VERIFY / "node_modules/vitest/vitest.mjs"), "run",
               "--config", str(COPY / "harness/sp4/named.config.mts"), "--configLoader", "runner",
               "--project", "unit", "--project", "render", "--maxWorkers=2", "--testTimeout=50000",
               "--reporter=dot", "--reporter=json", "--outputFile.json=" + str(prefix.with_suffix(".json")),
               *[str(path.relative_to(PACKAGE)) for path in paths]]
    assert paths and all(path.is_file() for path in paths)
    with prefix.with_suffix(".log").open("w") as log:
        result = subprocess.run(command, cwd=PACKAGE, env=env, stdout=log, stderr=subprocess.STDOUT, timeout=58)
    record = prefix.with_suffix(".json")
    if not record.exists():
        raise RuntimeError(f"{label}: runner returned {result.returncode} without a test record")
    observed = json.loads(record.read_text())["testResults"]
    if {Path(row["name"]) for row in observed} != set(paths):
        raise RuntimeError(f"{label}: report files differ from requested inputs")
    print(label, result.returncode, len(paths), flush=True)
    return observed, route_file.read_text().splitlines()


def assertions(rows):
    """Index repeated test titles by their occurrence within the file."""
    result = {}
    for row in rows:
        names = Counter()
        for case in row["assertionResults"]:
            title = case["fullName"]
            names[title] += 1
            result[(row["name"], title, names[title])] = case["status"]
    return result


def routes(lines):
    """Group ordered root routes and test counts by file and test title."""
    by_test, by_form = defaultdict(list), defaultdict(list)
    current = {}
    for line in lines:
        event = json.loads(line)
        file = event["file"]
        if event["kind"] == "start":
            key = file, event["name"]
            by_form[key].append([])
            current[file] = key
        elif event["kind"] == "test":
            by_test[file, event["name"]].append(tuple(event[key] for key in ("attached", "core", "product", "features")))
        elif event["kind"] == "root":
            if file not in current:
                current[file] = file, None
                by_form[current[file]].append([])
            by_form[current[file]][-1].append((event["engine"], event["feature"]))
    return by_test, by_form


def check_routes(expected, actual):
    """Require the same per-test counts and ordered form routes."""
    failed = False
    for label, before, after in zip(("test", "form"), routes(expected), routes(actual)):
        changes = {key for key in before.keys() | after.keys() if before.get(key) != after.get(key)}
        count = (lambda data: sum(len(roots) for cases in data.values() for roots in cases)) if label == "form" \
            else (lambda data: sum(map(len, data.values())))
        print(label, "records", count(before), count(after), "changed routes", len(changes))
        for key in sorted(changes, key=str):
            print("route changed", key, before.get(key), after.get(key))
        failed |= bool(changes)
    return failed


def batches(source, cohort, group, paths, width):
    """Give every Vitest call explicit paths and a bounded number of files."""
    return [(f"{cohort}-{group}-{start:03d}", source, group, paths[start:start + width])
            for start in range(0, len(paths), width)]


def run_class(workers, staged):
    """Compare behavior files to the whole record and extras to paired file runs."""
    files = sorted(path for path in (PACKAGE / "src").rglob("*")
                   if path.is_file() and TEST.search(path.name) and CLASS.search(path.name))
    behavior = [path for path in files if not GROUP.search(path.name)]
    whole = BASE / f"out/{BASE_LABEL}-whole.json"
    if not whole.is_file():
        whole = BASE.with_name("gates-br8") / "out/br8-whole.json"
    print("whole baseline", whole, flush=True)
    record = json.loads(whole.read_text())["testResults"]
    old_rows = [row for row in normalize_files(record) if Path(row["name"]) in set(behavior)]
    assert {Path(row["name"]) for row in old_rows} == set(behavior)
    new_jobs = batches(COPY, "new", "behavior", behavior, 4)
    old_jobs = []
    for group in ("workload", "scaling", "limits"):
        paths = [path for path in files if (match := GROUP.search(path.name)) and match[1] == group]
        old_jobs.extend(batches(staged, "old", group, paths, 1))
        new_jobs.extend(batches(COPY, "new", group, paths, 1))
    results = list(workers.map(run_batch, old_jobs + new_jobs))
    old = assertions(old_rows + [row for rows, _ in results[:len(old_jobs)] for row in rows])
    new = assertions([row for rows, _ in results[len(old_jobs):] for row in rows])
    print("class files", len(files), "base", dict(Counter(old.values())), "new", dict(Counter(new.values())))
    regressions = [key for key in old if old[key] == "passed" and new.get(key) != "passed"]
    for key in sorted(regressions):
        print("regression", *key, new.get(key, "missing"))
    for key in sorted(old.keys() & new.keys()):
        if old[key] == "failed" and new[key] == "passed":
            print("newly passed", *key)
    print("class regressions", len(regressions))
    return bool(regressions)


def run_refusals(workers):
    """Use the baseline's exact refusal files and save the rebuilt cohort."""
    events = [json.loads(line) for line in (BASE / f"out/instrument-{BASE_LABEL}-whole.jsonl").read_text().splitlines()]
    expected = [json.dumps({**event, "file": package_file(event["file"])}) for event in events]
    files = sorted({Path(json.loads(line)["file"]) for line in expected})
    actual = [line for _, lines in workers.map(run_batch, batches(COPY, "refusals", "behavior", files, 4)) for line in lines]
    (COPY / "out/instrument-sp4-whole.jsonl").write_text("\n".join(actual) + "\n")
    return check_routes(expected, actual)


def package_file(filename):
    """Resolve recorded files against the active package."""
    marker = "/packages/canard/schema-form/"
    return str(PACKAGE / filename.split(marker)[-1])


def normalize_files(rows):
    """Keep archived case results while rebasing their file names."""
    return [{**row, "name": package_file(row["name"])} for row in rows]


OUT.mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(max_workers=3) as workers:
    if sys.argv[1] == "refusals":
        sys.exit(run_refusals(workers))
    with TemporaryDirectory(prefix="base-", dir=OUT) as directory:
        staged = Path(directory) / BASE.name
        subprocess.run(
            [sys.executable, str(COPY / "harness/stageBaseline.py"), str(BASE), str(staged), "--vite"],
            check=True,
        )
        sys.exit(run_class(workers, staged))
