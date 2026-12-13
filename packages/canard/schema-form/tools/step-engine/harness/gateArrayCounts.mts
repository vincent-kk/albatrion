import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { Session } from 'node:inspector/promises';

const source = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(source + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(source + '/mountFieldNode.ts');
const widths = [64, 256, 1024];
const counts = {};
const coverage = new Session();
coverage.connect();
await coverage.post('Profiler.enable');
await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const settle = new URL('../settle/', import.meta.url).href;
for (const size of [4, 64]) {
  const row = [];
  for (const width of widths) {
    const properties = {
      open: { type: 'boolean' },
      v: { type: 'array', controls: { active: '/open' }, items: { type: 'string' } },
    };
    const items = Array.from({ length: size }, (_, index) => String(index));
    const defaultValue = { open: true, v: items };
    for (let index = 2; index < width; index++) {
      properties['p' + index] = { type: 'number' };
      defaultValue['p' + index] = index;
    }
    const root = buildFieldNodeTree({ jsonSchema: { type: 'object', properties }, defaultValue, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    assert.equal(root.find('/v')?.children?.length, size);
    const open = root.find('/open')!;
    await coverage.post('Profiler.takePreciseCoverage');
    open.setValue(false);
    const { result } = await coverage.post('Profiler.takePreciseCoverage');
    row.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
      .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
    assert.equal(root.find('/v'), null);
    assert.deepEqual(root.inactiveValues, [{ path: '/v', value: items }]);
  }
  counts[size] = row;
}
coverage.disconnect();
console.log(JSON.stringify({ widths, counts }));
for (const row of Object.values(counts)) assert.equal(new Set(row).size, 1);
