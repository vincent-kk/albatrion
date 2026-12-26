import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

/** Authored candidate groups used at the same array position. */
type ItemKind = 'object' | 'array' | 'leaf';

it.each<{
  position: 'items' | 'prefixItems';
  first: ItemKind;
  last: ItemKind;
  empty: unknown;
}>([
  { position: 'items', first: 'object', last: 'object', empty: {} },
  { position: 'items', first: 'array', last: 'array', empty: [] },
  { position: 'items', first: 'object', last: 'array', empty: {} },
  { position: 'prefixItems', first: 'object', last: 'array', empty: {} },
  { position: 'prefixItems', first: 'array', last: 'object', empty: [] },
  { position: 'items', first: 'leaf', last: 'object', empty: null },
])(
  'uses the first $first candidate for $position after the $last candidate leaves',
  ({ position, first, last, empty }) => {
    const candidates = {
      object: { type: 'object', properties: { x: { type: 'number' } } },
      array: { type: 'array', items: { type: 'number' } },
      leaf: { type: 'string' },
    };
    const initial = { object: { x: 5 }, array: [7], leaf: 'held' };
    const order: ItemKind[] = ['object', 'array', 'leaf'];
    const ordered = [first, ...order.filter((kind) => kind !== first)];
    const schema = {
      type: 'object',
      properties: {
        kind: { type: 'string' },
        v: {
          type: 'array',
          allOf: ordered.map((kind) => ({
            controls: { active: '#/kind === ' + JSON.stringify(kind) },
            [position]:
              position === 'items' ? candidates[kind] : [candidates[kind]],
          })),
        },
      },
    };
    const before = play(
      schema,
      { kind: first, v: [initial[first]] },
      { path: '/kind', value: last },
    );
    expect(before.readings.get('/v/0')).toMatchObject({
      isLive: true,
      types: [last === 'leaf' ? 'string' : last],
    });
    if (first !== last)
      expect(before.readings.get('/v')?.output).toEqual([
        last === 'array' ? [] : {},
      ]);
    const inactive = step(schema, before.state, {
      path: '/kind',
      value: 'neither',
    });
    expect(inactive.readings.get('/v/0')?.isLive).toBe(false);
    expect(inactive.readings.get('/v')?.output).toEqual([empty]);
  },
);

it.each([
  {
    shape: { type: 'object', properties: { n: { type: 'number' } } },
    value: { n: 1 },
    empty: {},
  },
  {
    shape: { type: 'array', items: { type: 'number' } },
    value: [1],
    empty: [],
  },
])(
  'uses the referenced $shape.type placeholder within the referring resource',
  ({ shape, value, empty }) => {
    const schema = {
      type: 'object',
      $defs: {
        scoped: {
          $id: 'scoped.json',
          $defs: { alias: { $ref: '#/$defs/shape' }, shape },
        },
      },
      properties: {
        enabled: { type: 'boolean' },
        list: {
          type: 'array',
          allOf: [
            {
              controls: { active: '#/enabled' },
              items: { $ref: 'scoped.json#/$defs/alias' },
            },
          ],
        },
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { enabled: true, list: [value] },
    });
    expect(loaded.readings.get('/list')?.output).toEqual([value]);
    const inactive = step(schema, loaded.state, {
      path: '/enabled',
      value: false,
    });
    expect(inactive.readings.get('/list/0')?.isLive).toBe(false);
    expect(inactive.readings.get('/list')?.output).toEqual([empty]);
  },
);
