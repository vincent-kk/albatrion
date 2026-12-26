import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Result, Schema } from './types';

/**
 * Read the facet one selected declaration set gives a position.
 * @param result - Reference result whose committed callbacks carry the selected schemas
 * @param path - Data path of the position
 * @returns The `minLength` of the position's selected schema, or `undefined`
 */
const minLengthAt = (result: Result, path: string): unknown => {
  const schema = result.state.committedCallbacks?.schemas.get(path)?.jsonSchema;
  return typeof schema === 'object' ? schema.minLength : undefined;
};

/**
 * Form with a seed beside the array `list`.
 * @param list - The array's own keywords and fragments
 * @returns Schema whose `seed` feeds any formula of `list`
 */
const listForm = (list: Schema): Schema => ({
  type: 'object',
  properties: { seed: { type: 'string' }, list: { type: 'array', ...list } },
});

it('gives a fragment’s items schema and controls to another declaration’s fixed position', () => {
  const schema = listForm({
    prefixItems: [{ type: 'string' }],
    allOf: [
      {
        controls: { derived: '../seed' },
        items: { type: 'string', minLength: 3 },
      },
    ],
  });
  const loaded = play(schema, { seed: 'S', list: ['a', 'b'] });
  const seeded = step(schema, loaded.state, { path: '/seed', value: 'T' });
  expect(seeded.readings.get('/list')?.output).toEqual(['T', 'T']);
  expect(minLengthAt(seeded, '/list/0')).toBe(3);
  expect(minLengthAt(seeded, '/list/1')).toBe(3);
});

it('gives a base declaration’s items schema to a fragment’s fixed position', () => {
  const schema = listForm({
    items: { type: 'string', minLength: 2 },
    allOf: [{ prefixItems: [{ type: 'string' }] }],
  });
  const loaded = play(schema, { list: ['a', 'b'] });
  expect(minLengthAt(loaded, '/list/0')).toBe(2);
  expect(minLengthAt(loaded, '/list/1')).toBe(2);
});

it('starts each declaration’s items after its own prefix when the prefixes differ in length', () => {
  const schema = listForm({
    prefixItems: [{ type: 'string' }],
    items: { type: 'string', minLength: 2 },
    allOf: [
      {
        controls: { derived: '../seed' },
        prefixItems: [
          { type: 'string' },
          { type: 'string' },
          { type: 'string' },
        ],
        items: { type: 'string', minLength: 5 },
      },
    ],
  });
  const loaded = play(schema, { seed: 'S', list: ['a', 'b', 'c', 'd'] });
  const seeded = step(schema, loaded.state, { path: '/seed', value: 'T' });
  expect(seeded.readings.get('/list')?.output).toEqual(['T', 'T', 'T', 'T']);
  expect(
    ['/list/0', '/list/1', '/list/2', '/list/3'].map((path) =>
      minLengthAt(seeded, path),
    ),
  ).toEqual([undefined, 2, 2, 5]);
});
