import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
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
for (const flips of [4, 64]) {
  const row = [];
  for (const width of widths) {
    const items = { enabled: { type: 'boolean' } };
    const item = { enabled: true };
    for (let i = 1; i < flips; i++) {
      items['x' + i] = { type: 'string', controls: { active: '../enabled' } };
      item['x' + i] = 'A';
    }
    const properties = { open: { type: 'boolean' }, v: {
      type: 'array', controls: { active: '/open', inactiveValue: [item] },
      items: { type: 'object', properties: items },
    } };
    const defaultValue = { open: true, v: [item] };
    for (let i = 2; i < width; i++) {
      properties['p' + i] = { type: 'number' };
      defaultValue['p' + i] = i;
    }
    const root = buildFieldNodeTree({ jsonSchema: { type: 'object', properties }, defaultValue, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    assert.equal(root.find('/v/0')?.children?.length, flips);
    const open = root.find('/open')!;
    await coverage.post('Profiler.takePreciseCoverage');
    open.setValue(false);
    const { result } = await coverage.post('Profiler.takePreciseCoverage');
    row.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
      .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
    assert.equal(root.find('/v'), null);
    assert.deepEqual(root.inactiveValues, [{ path: '/v', value: [item] }]);
  }
  counts[flips] = row;
}
coverage.disconnect();
console.log(JSON.stringify({ widths, counts }));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ widths, counts }) + '\n');
for (const row of Object.values(counts)) assert.equal(new Set(row).size, 1);
