import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { Session } from 'node:inspector/promises';


const src = packageRoot + '/src/core';
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { setContext } = await import(src + '/surface/runtime/setContext.ts');

const widths = [64, 256, 1024];
const counts = {};
const coverage = new Session();
coverage.connect();
await coverage.post('Profiler.enable');
await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const settle = new URL('../settle/', import.meta.url).href;
for (const flips of [4, 64]) {
  const row = [];
  for (const width of widths) {
    const entries = Array.from({ length: width }, (_, index) => [
      'x' + index,
      index < flips ? { type: 'string', controls: { active: '@.enabled === true' } } : { type: 'string' },
    ]);
    const root = buildFieldNodeTree({ jsonSchema: { type: 'object', properties: Object.fromEntries(entries) },
      defaultValue: Object.fromEntries(entries.map(([name]) => [name, 'data'])),
      context: { enabled: true }, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    assert.equal(root.children.length, width);
    await coverage.post('Profiler.takePreciseCoverage');
    setContext(root, { enabled: false });
    const { result } = await coverage.post('Profiler.takePreciseCoverage');
    row.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
      .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
    assert.equal(root.children.length, width - flips);
    assert.equal(root.inactiveValues.length, flips);
    assert.equal(root.find('/x0'), null);
  }
  counts[flips] = row;
}
coverage.disconnect();
console.log(JSON.stringify({ widths, counts }));
for (const row of Object.values(counts)) assert.equal(new Set(row).size, 1);
