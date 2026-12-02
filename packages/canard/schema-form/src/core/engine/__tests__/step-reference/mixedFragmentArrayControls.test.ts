import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Change the seed after loading fixed and repeated string positions.
 * @param list - The list's base shape and fragment controls.
 * @param values - Initial values protected during the load.
 * @returns The list output after the seed changes.
 */
function deriveList(list: Schema, values: string[]) {
  const schema: Schema = {
    type: 'object',
    properties: {
      seed: { type: 'string' },
      list: { type: 'array', ...list },
    },
  };
  const loaded = play(schema, { seed: 'S', list: values });
  return step(schema, loaded.state, { path: '/seed', value: 'T' }).readings.get(
    '/list',
  )?.output;
}

it('binds a homogeneous fragment control at another declaration’s fixed position', () => {
  expect(
    deriveList(
      {
        prefixItems: [{ type: 'string' }],
        allOf: [
          { controls: { derived: '../seed' }, items: { type: 'string' } },
        ],
      },
      ['a'],
    ),
  ).toEqual(['T']);
});

it('binds fragment controls across different fixed-prefix and repeated-tail boundaries', () => {
  expect(
    deriveList(
      {
        prefixItems: [{ type: 'string' }, { type: 'string' }],
        items: { type: 'string' },
        allOf: [
          {
            controls: { derived: '../seed' },
            prefixItems: [{ type: 'string' }],
            items: { type: 'string' },
          },
        ],
      },
      ['a', 'b', 'c'],
    ),
  ).toEqual(['T', 'T', 'T']);
});
