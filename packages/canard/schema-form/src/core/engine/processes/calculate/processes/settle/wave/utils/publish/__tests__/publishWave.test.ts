import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

import type * as publication from '../publishWave';

/** How many containers and cells had a first reader before and after each publication. */
const listed = vi.hoisted(() => ({
  before: [] as number[],
  after: [] as number[],
}));
vi.mock('../publishWave', async (load) => {
  const { publishWave } = await load<typeof publication>();
  return {
    publishWave: (...[state]: Parameters<typeof publishWave>) => {
      listed.before.push(state.work.newlyReadContainers.size);
      publishWave(state);
      listed.after.push(state.work.newlyReadContainers.size);
    },
  };
});

/** A row made in a later step of the input would build them in the snapshot once more. */
it('leaves none listed as read for the first time', () => {
  const number = { type: 'number' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        box: { type: 'object', properties: { a: number } },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              d: { ...number, controls: { derived: '(/box).a + 1' } },
            },
          },
        },
      },
    },
    defaultValue: { box: { a: 1 }, rows: [] },
  });
  listed.before.length = listed.after.length = 0;
  const rows = root.find('/rows');
  if (!isArrayNode(rows)) throw new Error('no list');
  rows.push({});
  expect(root.outputValue).toEqual({ box: { a: 1 }, rows: [{ d: 2 }] });
  expect(Math.max(...listed.before)).toBeGreaterThan(0);
  expect(new Set(listed.after)).toEqual(new Set([0]));
});
