# Benchmarks

`vitest bench` micro-benchmarks for schema-form core hot paths. Run in a Node
environment (no JSDOM) so they isolate schema-form's own cost from React mount
cost.

```bash
yarn bench            # run all benches once, print the table
yarn bench:watch      # re-run on change
```

## Render-delay regression guard (version-to-version)

`src/core/__benchmarks__/render-delay.bench.ts` exists to answer one question: **did a change between
two versions make the first render slower?** It does not freeze a single
number — it measures live every run, so you diff a baseline against a candidate.

Run both halves on the **same machine** (absolute numbers are hardware- and
load-dependent; only the delta is meaningful, which is why `benchmarks/.results/` is
git-ignored rather than committed):

```bash
# 1. snapshot the recent / released version
git checkout <recent-version>
yarn bench:baseline          # writes benchmarks/.results/baseline.json

# 2. diff the new version against it
git checkout <new-version>
yarn bench:compare           # runs live, prints a baseline-vs-current table
```

`bench:compare` prints each benchmark with its baseline time, current time, and
the ratio, so a render-delay regression shows up as a row that got slower.

### What the layers mean

`render-delay.bench.ts` tracks two layers across small / medium / large schemas
(5 → 150 terminals) so a regression points at its cause:

- `[mount]` — full node-tree construction, the headline render delay.
  - `validation off` — pure tree build.
  - `validation on` — default `ValidationMode`, so the per-mount validator
    guards (`stripSchemaExtensions` → `clone(schema)`) are on the hot path.
- `[guard]` — the isolated cost of the per-mount safety clones
  (`clone(schema)`, `clone(defaultValue)`), so their share of the mount can be
  read directly and watched version-to-version.

The other `src/core/__benchmarks__/*.bench.ts` files cover adjacent hot paths (node construction, branch
init, compute recalculation, event cascade, node lookup, object value read across
a pending child commit) and are included in the same baseline/compare run.

## Layout

- `src/**/__benchmarks__/*.bench.ts` — the `vitest bench` suites, picked by name in `vitest.bench.config.ts`.
- `benchmarks/distEngine/` — loaders for built workspace bundles and installed 0.16.x bundles used by diagnostic and version comparisons.
- `benchmarks/scripts/` — diagnostic and report scripts (`*.mjs`) from earlier measurement rounds.

## Engine work counts and frozen comparisons

From this package, run the scale table with the unit project. Set
`SCHEMA_FORM_SCALE_TABLE` to export JSON. The PR profile runs sizes 64 and 256,
and the full profile adds 1,024 and 4,096. A null growth exponent means one of
the adjacent counts was zero. Each completed cell is measured twice. The JSON
records each scenario's growing and fixed dimensions and the limits of each
work counter.

```bash
export SCHEMA_FORM_SCALE_TABLE="$PWD/benchmarks/.results/scale-table.json"
mkdir -p benchmarks/.results
yarn test --run --project unit --testTimeout 120000 src/core/engine/__tests__/scale-table/scaleTable.test.ts
```

Use two or more built ESM bundles with the alternating harness. Pass each name
and path with `--arm`. Use `--scenario name=size` to select workloads and set
their sizes individually. By default all ten shared workloads run at size
256 with 15 recorded rounds and at least 200 ms of timed operations per arm
slot. One complete round warms the arms before recording starts.

```bash
# Frozen bundles in a shared session
yarn node --expose-gc --import tsx benchmarks/alternating/compare.ts run --arm baseline=/path/to/baseline/index.mjs --arm candidate=dist/index.mjs --output benchmarks/.results/compare.json

# Measure this session's noise with one bundle in both arms
yarn node --expose-gc --import tsx benchmarks/alternating/compare.ts check --bundle dist/index.mjs --output benchmarks/.results/noise.json

# Measure retained heap per field from two mounted tree sizes
yarn node --expose-gc --import tsx benchmarks/alternating/compare.ts memory --arm candidate=dist/index.mjs --small 256 --large 1024 --output benchmarks/.results/heap.json
```

The harness cycles scenarios inside each round and times the arm order forwards
then backwards. Each slot uses the same number of fresh forms. Slot times are
summed by arm before division, so baseline / candidate above 1 means the
candidate was faster. Compare the median and interquartile range with a
same-bundle check under similar load. The two check arms import separate
copies so that bundle-local compiled state stays independent. The check's
spread around 1 is the session's noise floor. JSON records bundle hashes, size, rounds and timing
guides. A missing capability is reported per arm as `not runnable`.

Start Node with `--expose-gc`. Collection runs after untimed setup and before
each timed execution. When a runnable arm requires deferred settlement, every
arm times its operation plus the same event-loop turn and drains setup
outside the timer. Synchronous comparisons time the operation alone.

Memory mode holds one fresh root through collection, subtracts the small
form's retained heap from the large form's and divides by the difference in
field counts. It reports the median and quartiles over at least seven repeats.
