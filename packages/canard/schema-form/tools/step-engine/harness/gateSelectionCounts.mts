import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';
import { Session } from 'node:inspector/promises';

const surface = packageRoot + '/src/core/surface/utils/binding';
const { buildFieldNodeTree } = await import(surface + '/buildFieldNodeTree.ts');
const { mountFieldNode } = await import(surface + '/mountFieldNode.ts');

const widths = [64, 256, 1024];
const counts = {};
const settle = new URL('../settle/', import.meta.url).href;
const coverage = new Session();
coverage.connect();
await coverage.post('Profiler.enable');
await coverage.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });

for (const selector of ['allFields', 'typedFields']) {
  const bySize = {};
  for (const flips of [4, 64]) {
    const row = [];
    for (const width of widths) {
      const includesMode = selector === 'allFields';
      const properties = { mode: { type: 'string' } };
      const defaultValue = { mode: 's' };
      const stringBranch = includesMode ? { mode: { title: 'String mode' } } : {};
      const numberBranch = includesMode ? { mode: { title: 'Number mode' } } : {};
      const start = includesMode ? 1 : 0;
      for (let i = start; i < flips; i++) {
        stringBranch['x' + i] = { type: 'string' };
        numberBranch['x' + i] = { type: 'number' };
        defaultValue['x' + i] = 'A';
      }
      for (let i = flips; i < width; i++) {
        properties['p' + i] = { type: 'number' };
        defaultValue['p' + i] = i;
      }
      const jsonSchema = {
        type: 'object', properties,
        allOf: [
          { controls: { active: './mode === "s"' }, properties: stringBranch },
          { controls: { active: './mode === "n"' }, properties: numberBranch },
        ],
      };
      const root = buildFieldNodeTree({ jsonSchema, defaultValue, validationMode: 0 });

  assert.ok(root.runtime.settlementState, 'prepared native engine');
      mountFieldNode(root, undefined, undefined, { deferValidation: true });
      assert.equal(root.children.length, width + (includesMode ? 0 : 1));
      const former = root.find('/x' + start);
      assert.equal(former?.value, 'A');
      const mode = root.find('/mode');
      await coverage.post('Profiler.takePreciseCoverage');
      mode.setValue('n');
      const { result } = await coverage.post('Profiler.takePreciseCoverage');
      row.push(result.filter(({ url }) => url.startsWith(settle) || url.includes('/src/core/engine/settle/publish/') || !url)
        .flatMap(({ functions }) => functions).reduce((sum, fn) => sum + fn.ranges[0].count, 0));
      const next = root.find('/x' + start);
      assert.ok(next);
      assert.notEqual(next, former);
      assert.equal(next.value, undefined);
      assert.equal(former.isDetached, true);
      if (includesMode) assert.equal(mode.jsonSchema.title, 'Number mode');
    }
    bySize[flips] = row;
  }
  counts[selector] = bySize;
}
coverage.disconnect();
console.log(JSON.stringify({ widths, counts }));
for (const bySize of Object.values(counts))
  for (const row of Object.values(bySize)) assert.equal(new Set(row).size, 1);
