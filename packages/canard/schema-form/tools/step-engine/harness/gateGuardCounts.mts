import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { Session } from 'node:inspector/promises';

const core = packageRoot + '/src/core';
const { buildFieldNodeTree } = await import(core + '/surface/utils/binding/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(core + '/surface/utils/binding/mountFieldNode.ts');
const { createTestValidator } = await import(core + '/__tests__/fixtures/createTestValidator.ts');
const validator = createTestValidator();
const widths = [64, 256, 1024];
const counts: Record<number, number[]> = {};
const settle = new URL('../settle/', import.meta.url).href;
const coverage = new Session();
coverage.connect();
await coverage.post('Profiler.enable');
await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });

for (const flips of [4, 64]) {
  const row = [];
  for (const width of widths) {
    const properties: Record<string, { type: string }> = {};
    const before: typeof properties = {};
    const after: typeof properties = {};
    const defaultValue: Record<string, string | number> = { tag: 'then' };
    for (let i = 0; i < width; i++) {
      if (i < flips) {
        before['x' + i] = { type: 'string' };
        after['x' + i] = { type: 'number' };
        defaultValue['x' + i] = 'before';
      } else {
        properties['x' + i] = { type: 'number' };
        defaultValue['x' + i] = i;
      }
    }
    const root = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: { tag: { type: 'string' }, ...properties },
        if: { properties: { tag: { const: 'then' } }, required: ['tag'] },
        then: { properties: before },
        else: { properties: after },
      },
      defaultValue, validationMode: 0, validator,
    });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
    mountFieldNode(root, undefined, undefined, { deferValidation: true });
    const former = root.find('/x0');
    assert.equal(former.value, 'before');
    await coverage.post('Profiler.takePreciseCoverage');
    root.find('/tag').setValue('else');
    const { result } = await coverage.post('Profiler.takePreciseCoverage');
    row.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
      .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
    assert.equal(root.children.length, width + 1);
    assert.notEqual(root.find('/x0'), former);
    assert.equal(former.isDetached, true);
    assert.equal(root.find('/x0').value, undefined);
  }
  counts[flips] = row;
}
coverage.disconnect();
console.log(JSON.stringify({ widths, counts }));
for (const row of Object.values(counts)) {
  assert.ok(row.every((count) => count > 0));
  assert.equal(new Set(row).size, 1);
}
