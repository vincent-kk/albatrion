import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = (parts: object = {}) => ({ type: 'array', ...parts });
const itemsWhenOn = {
  controls: { active: './on === 1' },
  properties: { l: list({ items: { ...number, default: 3 } }) },
};
const form = (l: object | undefined, allOf?: object[]) =>
  ({
    type: 'object',
    properties: { on: number, ...(l && { l }) },
    ...(allOf && { allOf }),
  }) as unknown as AuthoredSchema;

/** Every output is the answer of the Lean model; a vacant position reads undefined. */
describe('an array position no applied declaration offers', () => {
  it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
    [
      'shows the value of the array until a field appears there anew',
      form(list(), [itemsWhenOn]),
      { on: 0, l: [1, 2] },
      [{ set: ['/on', 1] }, { set: ['/on', 0] }],
      [
        { on: 0, l: [1, 2] },
        { on: 1, l: [3, 3] },
        { on: 0, l: [undefined, undefined] },
      ],
    ],
    [
      'gives the values of the input that turns the fragment on to the fields',
      form(list(), [itemsWhenOn]),
      { on: 0, l: [1] },
      [{ set: ['', { on: 1, l: [5, null] }] }],
      [
        { on: 0, l: [1] },
        { on: 1, l: [5, 3] },
      ],
    ],
    [
      'moves rows that lost their fields to an input which also wrote them',
      form(list(), [itemsWhenOn]),
      { on: 1, l: [2, 3, 4, 5] },
      [
        { set: ['', { on: 0, l: [1, 2] }] },
        { insert: ['/l', 1, 5] },
        { remove: ['/l', 0] },
      ],
      [
        { on: 1, l: [2, 3, 4, 5] },
        { on: 0, l: [1, 2] },
        { on: 0, l: [1, 5, 2] },
        { on: 0, l: [5, 2] },
      ],
    ],
    [
      'keeps the originals of the fields apart from the values it holds',
      form(list(), [itemsWhenOn]),
      { on: 1, l: [1] },
      [
        { set: ['/on', 0] },
        { push: ['/l', 7] },
        { insert: ['/l', 0, 6] },
        { set: ['/on', 1] },
      ],
      [
        { on: 1, l: [1] },
        { on: 0, l: [undefined] },
        { on: 0, l: [undefined, 7] },
        { on: 0, l: [6, undefined, 7] },
        { on: 1, l: [3, 1, 3] },
      ],
    ],
    [
      'moves values in and out of the places of a tuple',
      form(
        list({
          prefixItems: [{ type: 'object', properties: { p: number } }],
        }),
      ),
      { l: [{ p: 1, x: 2 }, { p: 3 }, 's'] },
      [{ remove: ['/l', 0] }, { insert: ['/l', 0, { p: 7 }] }],
      [
        { l: [{ p: 1, x: 2 }, { p: 3 }, 's'] },
        { l: [{ p: 3 }, 's'] },
        { l: [{ p: 7 }, { p: 3 }, 's'] },
      ],
    ],
    [
      'keeps a value written while the array itself is undeclared for its branch',
      form(undefined, [
        {
          controls: { active: './on !== 1' },
          properties: { l: list({ items: number }) },
        },
      ]),
      { on: 2 },
      [{ set: ['', { on: 1, l: [2, 7] }] }, { set: ['/on', 0] }],
      [{ on: 2 }, { on: 1 }, { on: 0, l: [2, 7] }],
    ],
  ])('%s', (_title, schema, initial, inputs, outputs) => {
    expect(replayInputs(schema, initial, inputs).outputs).toEqual(outputs);
  });

  it('has no node, shows in the extras of a tuple and takes an update', () => {
    const { root } = replayInputs(
      form(list({ prefixItems: [number] })),
      { l: [1, 2, 'x'] },
      [],
    );
    const array = root.find('/l') as unknown as {
      extras: unknown;
      update(index: number, value: unknown): unknown;
    };
    expect(root.find('/l/1')).toBeNull();
    expect(array.extras).toEqual([2, 'x']);
    expect(array.update(1, 5)).toBe(5);
    expect(root.outputValue).toEqual({ l: [1, 5, 'x'] });
  });

  it('is read by conditions and formulas alike', () => {
    const schema = {
      type: 'object',
      properties: {
        l: list({ prefixItems: [number] }),
        z: { ...number, default: 1, controls: { active: '../l/1 === 1' } },
        y: { ...number, controls: { derived: '../l/1' } },
      },
    } as unknown as AuthoredSchema;
    const { outputs } = replayInputs(schema, { l: [0, 1] }, [
      { set: ['/l', [0, 2]] },
      { insert: ['/l', 0, 1] },
      { remove: ['/l', 1] },
      { insert: ['/l', 1, 1] },
    ]);
    expect(outputs).toEqual([
      { l: [0, 1], z: 1, y: 1 },
      { l: [0, 2], y: 2 },
      { l: [1, 0, 2], y: 0 },
      { l: [1, 2], y: 2 },
      { l: [1, 1, 2], z: 1, y: 1 },
    ]);
  });
});
