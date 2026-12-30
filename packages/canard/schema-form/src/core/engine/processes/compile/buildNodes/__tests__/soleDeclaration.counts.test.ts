import { afterEach, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import { blueprint } from '../../compile';

afterEach(() => vi.unstubAllGlobals());

/** Count the maps and sets that the compiler makes for a form of this many fields, each with one declaration and no condition. */
const countTables = (fields: number): Record<'maps' | 'sets', number> => {
  const schema = {
    type: 'object',
    properties: Object.fromEntries(
      Array.from({ length: fields }, (_, index) => [`f${index}`, { type: 'number' }]),
    ),
  } as BlueprintSchema;
  const made = { maps: 0, sets: 0 };
  const count = (kind: keyof typeof made, target: MapConstructor | SetConstructor) =>
    new Proxy(target, {
      construct: (constructor, values, created) => {
        made[kind]++;
        return Reflect.construct(constructor, values, created);
      },
    });
  vi.stubGlobal('Map', count('maps', Map));
  vi.stubGlobal('Set', count('sets', Set));
  // None is expected for a field, so one of each shows that the counters count.
  expect([new Map(), new Set()].map(({ size }) => size)).toEqual([0, 0]);
  expect(made).toEqual({ maps: 1, sets: 1 });
  blueprint(schema);
  vi.unstubAllGlobals();
  return made;
};

it('makes no table for a field that has one declaration', () => {
  const few = countTables(10);
  const many = countTables(110);
  expect({
    maps: (many.maps - few.maps) / 100,
    sets: (many.sets - few.sets) / 100,
  }).toEqual({ maps: 0, sets: 0 });
});
