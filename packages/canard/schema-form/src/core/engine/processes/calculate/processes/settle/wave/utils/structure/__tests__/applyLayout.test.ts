import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type * as applying from '../selection/applySelection';

/** Whether the row of each applied selection had ended by then. */
const applied = vi.hoisted(() => [] as boolean[]);
vi.mock('../selection/applySelection', async (load) => {
  const { applySelection } = await load<typeof applying>();
  return {
    applySelection: (...call: Parameters<typeof applySelection>) => {
      const [state, id] = call;
      applied.push(state.work.endedOccurrences.has(id));
      applySelection(...call);
    },
  };
});

it('applies no selection of a row that has ended', () => {
  const number = { type: 'number' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: {
            rows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  tag: { ...number, controls: { active: '/on !== 1' } },
                },
                allOf: [
                  {
                    controls: { active: './tag === undefined' },
                    properties: { mark: { ...number, default: 4 } },
                  },
                ],
              },
            },
          },
        },
      ],
    },
    defaultValue: { on: 0, rows: [{ tag: 1 }] },
  });
  applied.length = 0;
  root.find('/on')?.setValue(1);
  // The list appears without a value, so the step that decides the conditions of its row ends the row.
  expect(root.outputValue).toEqual({ on: 1 });
  expect(applied).toContain(false);
  expect(applied).not.toContain(true);
});
