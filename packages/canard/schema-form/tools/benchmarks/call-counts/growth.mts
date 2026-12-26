// From the package directory: node --import tsx tools/benchmarks/call-counts/growth.mts [--sizes 64,256] [--only <scenario>]
// Compares how often each block of code runs at two form sizes and fails on work that newly grows with the form.
// growing-functions.tsv holds the growth already known; a listed row that no longer grows fails too, so it is removed.
// Copying or listing keys inside the JavaScript runtime (object spread, Object.keys) is invisible here: time it instead.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { parseArgs } from 'node:util';
import { setFlagsFromString } from 'node:v8';

import { type GrowthScenario, growthScenarios } from './growthScenarios.mts';
import { packageRoot } from './packageRoot.mjs';

// Optimized code inlines calls that the counters then miss, and counting has to start before the engine loads.
for (const flag of ['--no-opt', '--no-maglev', '--no-sparkplug']) setFlagsFromString(flag);
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
const { nativeSourceArm } = await import('./nativeSourceArm.mts');
const { SetValueOption, setContext } = await import(`${packageRoot}/src/core/index.ts`);
const engine = nativeSourceArm('growth').engine as { create(schema: unknown, value: unknown): any };
assert.equal(typeof SetValueOption.Merge, 'number', 'SetValueOption.Merge is not where this tool reads it');

const { values } = parseArgs({ options: { sizes: { type: 'string', default: '64,256' }, only: { type: 'string' } } });
const [small, large] = values.sizes.split(',').map(Number);
assert.ok(small > 0 && large > small, '--sizes takes a smaller and a larger form size');
const listed = readFileSync(new URL('./growing-functions.tsv', import.meta.url), 'utf8')
  .trimEnd().split('\n').slice(1).filter((line) => !values.only || line.startsWith(`${values.only}\t`));

/** Name a function by its source file so the listed rows survive edits to that file. */
const place = (url: string) => url.replace(/^.*\/packages\/(canard\/schema-form\/)?/, '') || 'formula';
const isMeasured = (url: string) => url === '' || (/\/packages\/(canard|winglet)\//.test(url) && !url.includes('/tools/') && !url.includes('/benchmarks/'));

/** Run one scenario at one size and count, per function, the runs of its busiest block over two inputs. */
async function count({ schema, value, input, isUnchanged = false }: GrowthScenario, n: number) {
  const mount = () => engine.create(schema(n), value(n));
  const root = mount();
  const act = input?.(root, n, SetValueOption.Merge, setContext);
  const read = (target: any) => JSON.stringify([target.value, target.outputValue]);
  const run = (i: number) => (act ? (act(i), root) : mount());
  for (let i = 0; i < 4; i++) read(run(i));
  await session.post('Profiler.takePreciseCoverage');
  for (const i of [4, 5]) {
    const target = run(i);
    void [target.value, target.outputValue];
  }
  const { result } = await session.post('Profiler.takePreciseCoverage');
  if (act) assert.equal(read(run(6)) === read(run(7)), isUnchanged, isUnchanged ? 'The input changes the form' : 'The input does not change the form');
  const counts = new Map<string, number>();
  for (const { url, functions } of result)
    if (isMeasured(url))
      for (const { functionName, ranges } of functions) {
        const key = `${functionName || '(anonymous)'}\t${place(url)}`;
        counts.set(key, (counts.get(key) ?? 0) + Math.max(...ranges.map((range) => range.count)));
      }
  assert.ok([...counts.values()].some(Boolean), 'No engine code was counted');
  return counts;
}

// Loading may sort its n fields, so growth up to n log n is accepted there.
const sortingRatio = (large * Math.log(large)) / (small * Math.log(small));
const found: string[] = [];
for (const [name, scenario] of Object.entries(growthScenarios)) {
  if (values.only && values.only !== name) continue;
  try {
    const before = await count(scenario, small);
    const after = await count(scenario, large);
    for (const [key, high] of after) {
      const low = before.get(key) ?? 0;
      const isGrowing = high - low >= (large - small) / 2;
      const isFasterThanForm = high > low * sortingRatio * 1.1;
      if (isGrowing && (scenario.touches === 'constant' || isFasterThanForm)) found.push(`${name}\t${key}`);
    }
  } catch (error) {
    const refusal = (error as { details?: { refusal?: string } }).details?.refusal;
    if (!refusal) throw error;
    found.push(`${name}\trefused\t${refusal}`);
  }
}
const added = found.filter((line) => !listed.includes(line));
const gone = listed.filter((line) => !found.includes(line));
for (const line of added) console.log(`new growth: ${line}`);
for (const line of gone) console.log(`no longer grows, remove the row: ${line}`);
console.log(`${found.length} growing, ${added.length} new, ${gone.length} gone (${small} to ${large})`);
process.exitCode = added.length || gone.length ? 1 : 0;
