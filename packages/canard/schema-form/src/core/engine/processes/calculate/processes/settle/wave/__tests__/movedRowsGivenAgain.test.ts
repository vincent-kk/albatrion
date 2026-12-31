import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const controls = { active: '/a === 1' };

/** What `/r/1/p` shows in the output, and whether its first row has a field. */
type Reading = readonly [value: unknown, hasField: boolean];

/**
 * Open a list whose only row keeps a `p` and put a row before it. A handler in the new row turns `/a` on and writes to the row that moved.
 * @param first - What the first place declares beside `w`.
 * @param later - What every other place declares.
 * @param kept - What the row brings as `p`.
 * @param given - What the handler writes.
 * @param turns - Values for `/b`, set one after the other.
 * @returns What shows after the move, and after each value of `/b`.
 */
const moveAndGive = (
  first: object,
  later: object,
  kept: unknown,
  given: Readonly<Record<string, unknown>>,
  turns: readonly number[] = [],
): readonly Reading[] => {
  const inject = (value: unknown) =>
    value === 1 ? { ...given, '/a': 1 } : undefined;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        b: number,
        r: {
          type: 'array',
          prefixItems: [
            {
              type: 'object',
              properties: { w: { ...number, controls: { inject } }, ...first },
            },
          ],
          items: { type: 'object', ...later },
        },
      },
    } as unknown as AuthoredSchema,
    defaultValue: { r: [{ p: kept }] },
  }) as FieldNode;
  const read = (): Reading => [
    (root.outputValue as { r: { p?: unknown }[] }).r[1].p,
    root.find('/r/1/p/0') !== null,
  ];
  const list = root.find('/r') as FieldNode & {
    insert(index: number, value: unknown): unknown;
  };
  list.insert(0, { w: 1 });
  const shown = [read()];
  for (const turn of turns) {
    root.find('/b')!.setValue(turn as never);
    shown.push(read());
  }
  return shown;
};

/** `p` is an object as `/a` is on, and a list with rows as a condition holds. */
const declareRows = (...conditions: string[]) => ({
  allOf: [
    { properties: { p: { properties: {}, controls } } },
    ...conditions.map((active) => ({
      controls: { active },
      properties: { p: { type: 'array', items: number } },
    })),
  ],
});

/** Every value is the answer of the Lean model; the table `moved-rows-given-again` holds the wide forms. */
describe('a row that moved and that a handler gives a value', () => {
  it.each([
    ['the row', { '/r/1': { p: [9] } }],
    ['the list around it', { '/r': [{ w: 1 }, { p: [9] }] }],
  ])(
    'has what a list in it got, though its own value ends the condition of the rows: %s',
    (_, given) => {
      const later = declareRows('/r/1/p/0 === undefined');
      expect(moveAndGive({}, later, [7], given)).toEqual([[[9], false]]);
    },
  );

  it('shows the list it kept where its list is given anew, and gives the field of a row what the handler wrote', () => {
    const later = declareRows('/r/1/p/0 !== 7', '/b === 1');
    const given = { '/r': [{ w: 1 }, { p: [9] }] };
    expect(
      moveAndGive({ p: { type: 'array' } }, later, [7], given, [1, 0]),
    ).toEqual([
      [[7], false],
      [[9], true],
      [[9], true],
    ]);
  });

  it.each([7, 9])(
    'gives a field that appears %j also where the row shows 7 there itself',
    (value) => {
      const later = { properties: { p: { ...number, controls } } };
      expect(moveAndGive({}, later, 7, { '/r/1': { p: value } })).toEqual([
        [value, false],
      ]);
    },
  );

  it('gives nothing to a field that a piece declares from now on', () => {
    const later = { allOf: [{ controls, properties: { p: number } }] };
    expect(moveAndGive({}, later, 7, { '/r/1': { p: 7 } })).toEqual([
      [undefined, false],
    ]);
  });
});
