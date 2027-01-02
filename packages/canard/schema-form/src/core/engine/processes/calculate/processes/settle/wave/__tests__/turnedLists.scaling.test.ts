import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const work = vi.hoisted(() => ({ divisions: 0, rows: 0 }));
vi.mock('../../utils/install/keepOwnRows', async (load) => {
  const actual = await load<typeof import('../../utils/install/keepOwnRows')>();
  return {
    ...actual,
    keepOwnRows: (
      ...[state, list, readOwn]: Parameters<typeof actual.keepOwnRows>
    ) => {
      work.divisions++;
      return actual.keepOwnRows(state, list, (row, index) => {
        work.rows++;
        return readOwn(row, index);
      });
    },
  };
});

const number = { type: 'number' };
const when = (active: string, k: object) => ({
  controls: { active },
  properties: { k },
});

/** Load a list and turn its field to a number, and count how often the list was divided and how many rows were read for it. */
function countTurn(rows: number) {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number },
      allOf: [
        when('./on === 1', { type: 'array', items: number }),
        when('./on === 0', number),
      ],
    } as AuthoredSchema,
    defaultValue: {
      on: 1,
      k: Array.from({ length: rows }, (_, index) => index),
    } as never,
  });
  work.divisions = 0;
  work.rows = 0;
  root.find('/on')!.setValue(0 as never);
  expect(root.find('/k')?.type).toBe('number');
  const turned = { ...work };
  root.find('/on')!.setValue(1 as never);
  expect(root.find(`/k/${rows - 1}`)?.value).toBe(rows - 1);
  return turned;
}

it.each([50, 100, 200])(
  'divides a list of %i rows once when another type takes its place',
  (rows) => {
    expect(countTurn(rows)).toEqual({ divisions: 1, rows });
  },
);
