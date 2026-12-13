import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';


const source = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(source + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/mountFieldNode.ts');
const widths = [64, 256, 1024];
const counts: number[] = [];
const callbacks: number[] = [];
const coverage = new Session();
coverage.connect();
await coverage.post('Profiler.enable');
await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const settle = new URL('../settle/', import.meta.url).href;

for (const width of widths) {
  let fired = 0;
  const number = { type: 'number' };
  const properties = {
    input: { ...number, controls: { injectTo: (value: number) => { fired++; return [['/sink', value + 1]]; } } },
    sink: number,
  };
  const defaultValue = { input: 0, sink: 1 };
  for (let index = 2; index < width; index++) {
    properties['value' + index] = number;
    defaultValue['value' + index] = index;
  }
  const root = buildFieldNodeTree({ jsonSchema: { type: 'object', properties }, defaultValue, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  const input = root.find('/input');
  fired = 0;
  await coverage.post('Profiler.takePreciseCoverage');
  input.setValue(10);
  const { result } = await coverage.post('Profiler.takePreciseCoverage');
  counts.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
    .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
  callbacks.push(fired);
  assert.equal(fired, 1);
  assert.equal(root.find('/sink').value, 11);
}
coverage.disconnect();
console.log(JSON.stringify({ widths, counts, callbacks }));
assert.equal(new Set(counts).size, 1);
