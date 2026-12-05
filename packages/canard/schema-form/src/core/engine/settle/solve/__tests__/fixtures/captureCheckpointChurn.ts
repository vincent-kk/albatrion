import { vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

import * as solver from '../../solve';
import { CheckpointReadings } from '../../utils/view/CheckpointReadings';
import { readOccupiedPageCounts } from './readOccupiedPageCounts';

/**
 * Sample the selected directories after complete birth/departure pairs.
 * @param kind - Extent deletion or gate-driven withdrawal with a returned lifetime
 * @returns Live directory storage at 1, 16 and 256 repetitions.
 */
export function captureCheckpointChurn(kind: 'extent' | 'withdrawal') {
  const spy = vi.spyOn(solver, 'solve');
  try {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          stable: { type: 'number' },
          rows: { type: 'array', items: { type: 'object', properties: { value: { type: 'number' } } } },
          show: { type: 'boolean' },
          branch: {
            type: 'object',
            controls: { active: '../show === true' },
            properties: { leaf: { type: 'number' } },
          },
        },
      },
      defaultValue: { stable: 1, rows: [{ value: 1 }], show: true, branch: { leaf: 1 } },
    });
    const array = root.find('/rows');
    const show = root.find('/show');
    if (!isArrayNode(array) || !show) throw new Error('Missing fixed churn fixture');
    const samples = [];
    const lifetime = new Set<number>();
    for (let repetition = 1; repetition <= 256; repetition++) {
      if (kind === 'extent') {
        array.push({ value: repetition });
        array.pop();
      } else {
        show.setValue(false);
        show.setValue(true);
        const branch = root.find('/branch');
        if (!branch) throw new Error('Expected the withdrawn branch to return');
        const result = spy.mock.results.at(-1);
        if (result?.type === 'return' && result.value.kind === 'solved')
          for (const field of result.value.view.fields.values())
            if (field.context.dataPath === '/branch') lifetime.add(field.instance);
      }
      const result = spy.mock.results.at(-1);
      spy.mockClear();
      if (repetition !== 1 && repetition !== 16 && repetition !== 256) continue;
      if (result?.type !== 'return' || result.value.kind !== 'solved' ||
        !(result.value.view.fields instanceof CheckpointReadings)) throw new Error('Missing selected checkpoint');
      const { rows, children, live, order } = result.value.view.fields.checkpoint;
      const links = Reflect.get(order, '__links__');
      const blocks: { entries(): Iterable<readonly [string, { parents: readonly object[] }]> } = Reflect.get(links, '__pages__');
      const entries = [...blocks.entries()];
      const read = (directory: object) => readOccupiedPageCounts(Reflect.get(directory, '__root__'));
      samples.push({
        rows: read(rows),
        publication: read(live.pages),
        children: read(children),
        links: { pages: entries.length, cells: entries.reduce((size, [, block]) => size + block.parents.length, 0) },
      });
    }
    return { samples, lifetimes: lifetime.size };
  } finally {
    spy.mockRestore();
  }
}
