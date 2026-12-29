import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

import { active, list, number, object } from './fixtures/schemaPieces';

/**
 * A row takes along what a reset gives it, and so do the rows inside it, wherever it goes and comes back from. The model has no
 * reset, so every form is judged by the list that has one definition for all places.
 */

const numbers = list(number);
const row = (x: object) => object({ x });
/** A row whose `x` has a type for each value of the field `mode`, in the order given. */
const either = (...types: [mode: number, x: object][]) =>
  object(
    {},
    {
      allOf: types.map(([mode, x]) => ({
        ...active(`/mode === ${mode}`),
        properties: { x },
      })),
    },
  );

/**
 * Change the number 7 of a list inside a row to 9, move the row, and reset the number.
 * @param places - The definitions of the first place and of the others; a place without one is left out.
 * @param at - Where the row stands at first.
 * @param moves - How often a row before it comes or goes.
 * @returns The number, or undefined where the place has no field for it.
 */
function resetAfter(
  { first, rest }: { first?: object; rest?: object },
  at: 0 | 1,
  moves: number,
): unknown {
  const rows = [{ x: [7] }];
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        mode: number,
        rows: {
          type: 'array',
          ...(first && { prefixItems: [first] }),
          ...(rest && { items: rest }),
        },
      },
    } as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
    defaultValue: { mode: 1, rows: at ? [{}, ...rows] : rows },
  }) as unknown as FieldNode;
  const outer = root.find('/rows') as ArrayNode;
  root.find(`/rows/${at}/x/0`)!.setValue(9);
  let place: number = at;
  for (let move = 0; move < moves; move++) {
    if (place) outer.remove(0);
    else outer.insert(0, {});
    place = 1 - place;
  }
  const inner = root.find(`/rows/${place}/x/0`);
  expect(inner?.value).toBe(inner ? 9 : undefined);
  inner?.resetSubtree();
  return inner?.value;
}

it.each([
  ['one definition', { rest: row(numbers) }],
  ['two that say the same', { first: row(numbers), rest: row(numbers) }],
  [
    'a list written before a number',
    { first: row(numbers), rest: either([1, numbers], [0, number]) },
  ],
  [
    'a list written after a number',
    { first: row(numbers), rest: either([0, number], [1, numbers]) },
  ],
  [
    'a list written after a number at both places',
    {
      first: either([0, number], [1, numbers]),
      rest: either([0, number], [1, numbers]),
    },
  ],
])('a reset gives a moved row its first value: %s', (_, places) => {
  for (const at of [0, 1] as const)
    for (const moves of [0, 1, 2, 3])
      expect({ at, moves, value: resetAfter(places, at, moves) }).toEqual({
        at,
        moves,
        value: 7,
      });
});

it.each([
  [
    'another type at the first place',
    { first: row(number), rest: row(numbers) },
    1,
  ],
  ['another type behind it', { first: row(numbers), rest: row(number) }, 0],
  ['no field at the first place', { first: object({}), rest: row(numbers) }, 1],
  ['no field behind it', { first: row(numbers), rest: object({}) }, 0],
  ['no definition behind it', { first: row(numbers) }, 0],
] as const)(
  'a reset gives a row its first value once it is back from a place with %s',
  (_, places, at) => {
    expect(resetAfter(places, at, 2)).toBe(7);
    expect(resetAfter(places, at, 4)).toBe(7);
  },
);
