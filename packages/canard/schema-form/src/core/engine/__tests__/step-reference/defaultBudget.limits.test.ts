import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import type { HandlerContext, Schema } from './types';

it('continues the lineage through dormant slots with newly admitted lifetimes', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      idx: { type: JSON_VALUE_TYPES },
      rows: {
        items: {
          properties: {
            i: { type: JSON_VALUE_TYPES },
            x: {
              type: JSON_VALUE_TYPES,
              controls: {
                active: '../i === ../../../idx',
                injectTo: (value: unknown, context: HandlerContext) =>
                  value === 1
                    ? { '/idx': Number(context.dataPath.split('/')[2]) + 1 }
                    : undefined,
              },
            },
          },
        },
      },
    },
  };
  const rows = Array.from({ length: 66 }, (_, i) => ({ i, x: 1 }));
  const written = play(schema, { idx: -1, rows }, { path: '/idx', value: 0 });
  expect(written.calls).toHaveLength(64);
  expect(written.error?.kind).toBe('inject');
  expect(written.error?.members.map(({ path }) => path)).toEqual([
    '/rows/64/x',
  ]);
  expect(written.readings.get('/idx')?.output).toBe(0);
});
