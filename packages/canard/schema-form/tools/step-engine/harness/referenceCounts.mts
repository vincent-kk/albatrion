import { packageRoot } from '../paths.mjs';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';

const source = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(source + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/mountFieldNode.ts');
const widths = [64, 256, 1024];
const calls: number[] = [];
const coverage = new Session();
coverage.connect();
await coverage.post('Profiler.enable');
await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const settle = new URL('../settle/', import.meta.url).href;

for (const width of widths) {
  const number = { type: 'number' };
  const ref = { $ref: '#/$defs/N' };
  const properties = { tree: ref };
  let tree = { number: 1 };
  let path = '/number';
  for (let depth = 0; depth < 6; depth++) {
    tree = { next: tree };
    path = '/next' + path;
  }
  path = '/tree' + path;
  const defaultValue = { tree };
  for (let index = 0; index < width; index++) {
    properties['field' + index] = number;
    defaultValue['field' + index] = index;
  }
  const jsonSchema = { type: 'object', properties, $defs: {
    N: { type: 'object', properties: { number, next: ref } },
  } };
  const root = buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
  mountFieldNode(root, undefined, undefined, { deferValidation: true });
  const leaf = root.find(path);
  assert.ok(leaf?.isActive && leaf.value === 1);
  assert.equal(path.split('/').length - 1, 8);
  await coverage.post('Profiler.takePreciseCoverage');
  leaf.setValue(2);
  const { result } = await coverage.post('Profiler.takePreciseCoverage');
  calls.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
    .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
  assert.equal(leaf.value, 2);
}
coverage.disconnect();
console.log(JSON.stringify({ widths, calls }));
assert.equal(new Set(calls).size, 1);
