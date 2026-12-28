import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';


const number = { type: 'number' };
const object = (properties: object, more?: object) => ({
  type: 'object',
  properties,
  ...more,
});
const list = (items?: object) => ({ type: 'array', ...(items && { items }) });
/** A piece that applies while the condition holds. */
const piece = (active: string, properties: object) => ({
  allOf: [{ controls: { active }, properties }],
});

/** A field that stays hidden. */
const off = { ...number, controls: { active: '../p === 1' } };

/** Pieces that make `c` a number until `on` is 1, and then of another type. */
const turning = (c: object) => ({
  allOf: [
    { controls: { active: '/on !== 1' }, properties: { c: number } },
    { controls: { active: '/on === 1' }, properties: { c } },
  ],
});

type Case = [
  title: string,
  fields: object,
  form: object,
  initial: object,
  write: Readonly<Record<string, unknown>>,
  output: object,
];

/** Give the handler its turn and compare the output. */
function playNames(...[, fields, form, initial, write, output]: Case): void {
  const inject = (value: unknown) => (value === 1 ? write : undefined);
  const root = nodeFromJSONSchema({
        jsonSchema: object({ go: { ...number, controls: { inject } }, ...fields }, form) as any,
        defaultValue: initial,
      }) as unknown as FieldNode;
  root.find('/go')!.setValue(1);
  expect(root.outputValue).toEqual({ go: 1, ...output }

/** Every output is the answer of the Lean model. A handler of `go` writes once `go` is 1, and `go` is left out. */
it.each<Case>([
  [
    'a key that a piece declares in the same wave',
    { on: number, b: object({}, piece('/on === 1', { x: number })) },
    {},
    { on: 0, b: {} },
    { '/b/x': 5, '/on': 1 },
    { on: 1 },
  ],
  [
    'a key of a whole object that lets the piece apply',
    { b: object({}, piece('./p === 2', { u: number })) },
    {},
    { b: { q: 1 } },
    { '/b': { p: 2, u: 0 } },
    { b: { p: 2 } },
  ],
  [
    'a row that the list has until a piece declares its rows',
    { on: number, l: list() },
    piece('/on === 1', { l: { items: object({ q: number }) } }),
    { on: 0, l: [] },
    { '/l': [{ q: 4 }], '/l/0': { q: 5, z: 6 }, '/on': 1 },
    { on: 1, l: [undefined] },
  ],
  [
    'the key of a row whose own piece appears with it',
    { l: list(object({}, piece('/go === 1', { r: number }))) },
    {},
    {},
    { '/l': [{ r: 2, z: 3 }] },
    { l: [{ z: 3 }] },
  ],
  [
    'the field of a row whose piece ends in the same wave',
    {
      b: object(
        { p: number, l: list(object({ x: number })) },
        piece('./p === 1', { l: { items: { properties: { s: number } } } }),
      ),
    },
    {},
    { b: { p: 1 } },
    { '/b': { p: 0, l: [{ s: 1, z: 2 }] } },
    { b: { p: 0, l: [{ z: 2 }] } },
  ],
  [
    'the field of an object that appears while its piece ends',
    {
      on: number,
      show: number,
      b: object({ a: number }, { controls: { active: '/show === 1' } }),
    },
    piece('/on === 1', { b: { properties: { f: number } } }),
    { on: 1, show: 0, b: { a: 1 } },
    { '/b': { f: 4, z: 5 }, '/on': 0, '/show': 1 },
    { on: 0, show: 1, b: { a: 1, z: 5 } },
  ],
  [
    'the field of an object at a place that turns to its type',
    { on: number },
    turning(object({ q: number })),
    { on: 0, c: { w: 7 } },
    { '/c': { q: 1, z: 3 }, '/on': 1 },
    { on: 1, c: { z: 3 } },
  ],
  [
    'the rows of a list at a place that turns to its type',
    { on: number },
    turning(list(number)),
    { on: 0 },
    { '/c': [1, 2], '/on': 1 },
    { on: 1, c: [undefined, undefined] },
  ],
])('drops %s', (...names) => playNames(...names));

/** The object keeps such a key until a field shows there. */
it.each<Case>([
  [
    'a key of a new row whose piece applies there but keeps the field hidden',
    { on: number, c: list(object({ a: number }, piece('/on === 1', { u: off }))) },
    {},
    { on: 1, c: [] },
    { '/c': [{ a: 1, u: 5 }] },
    { on: 1, c: [{ a: 1, u: 5 }] },
  ],
  [
    'a key of an object that appears with such a piece',
    {
      on: number,
      c: {
        ...object({ a: number }, piece('/on === 1', { u: off })),
        controls: { active: '/on === 1' },
      },
    },
    {},
    { on: 0 },
    { '/on': 1, '/c': { a: 1, u: 5 } },
    { on: 1, c: { a: 1, u: 5 } },
  ],
])('keeps %s', (...names) => playNames(...names));
});

/** What the caller gives is divided by the declarations it brings about. Both outputs are the answers of the Lean model. */
describe('the caller gives every field its part of an object that appears', () => {
  const mount = (form: object, initial: object) =>
    nodeFromJSONSchema({
      jsonSchema: object(
        {
          on: number,
          k: number,
          c: object({ q: number }, { controls: { active: '/on === 1' } }),
        },
        form,
      ) as any,
      defaultValue: initial,
    }) as unknown as FieldNode;

  it('with a piece of it', () => {
    const root = mount(
      piece('/on === 1', { c: { properties: { v: number } } }),
      { on: 0, c: { q: 1 } },
    );
    root.setValue({ on: 1, c: { q: 2, v: 4, w: 5 } });
    expect(root.outputValue).toEqual({ on: 1, c: { q: 2, v: 4, w: 5 } });
  });

  it('in a conflict, once that ends', () => {
    const root = mount(piece('/k === 1', { c: number }), { on: 0, k: 0 });
    expect(() =>
      root.setValue({ on: 1, k: 1, c: { q: 2, w: 5 } }),
    ).toThrow('conflict');
    root.setValue({ k: 0 }, SetValueOption.Merge);
    expect(root.outputValue).toEqual({ on: 1, k: 0, c: { q: 2, w: 5 } });
  });
});

/** `b` appears with what the input gives it, which is protected. Every output is the answer of the Lean model. */
it.each([
  [
    'leaves a protected key whose name a hidden field has with the object',
    { on: { '/b': { v: 1 } } },
    { on: 1, b: { h: 0 } },
    { on: 1, b: { h: 0, v: 1 } },
  ],
  [
    'makes the name of a hidden field no key of the object',
    { on: { '/b': { a: 2, h: 5, z: 6 } } },
    { on: 1, b: { a: 1 } },
    { on: 1, b: { a: 1, z: 6 } },
  ],
  [
    'gives a field that has appeared the name of a protected key',
    { go: { '/m': 1, '/k': 1 }, k: { '/b': { v: 1, h: 5 } } },
    { on: 1, go: 1, b: { h: 0, a: 1 } },
    { on: 1, m: 1, go: 1, k: 1, b: { h: 5, a: 1, v: 1 } },
  ],
])(
  'a rule that gives an object %s',
  (_, writes: Readonly<Record<string, object>>, input, output) => {
    const trigger = (name: string) => ({
      ...number,
      controls: {
        inject: (value: unknown) => (value === 1 ? writes[name] : undefined),
      },
    });
    const root = nodeFromJSONSchema({
          jsonSchema: object({
            on: trigger('on'),
            m: number,
            go: trigger('go'),
            k: trigger('k'),
            b: object(
              { h: { ...number, controls: { active: '/m === 1' } }, a: number },
              { controls: { active: '/on === 1' } },
            ),
          }) as any,
          defaultValue: { on: 0, b: { a: 2 } },
        }) as unknown as FieldNode;
    root.setValue(input);
    expect(root.outputValue).toEqual(output);
  },
);

/** The output is the answer of the Lean model. */
it('a rule gives no name of a piece that ended to a row that returns with its list', () => {
  const inject = (value: unknown) =>
    value === 1 ? { '/b': { l: [{ z: 1 }] } } : undefined;
  const row = object({ p: number });
  const root = nodeFromJSONSchema({
        jsonSchema: object({
          on: { ...number, controls: { inject } },
          k: number,
          b: object(
            { l: { ...list(row), controls: { active: '/on === 1' } } },
            piece('/k === 1', {
              l: { items: { properties: { s: { ...number, default: 7 } } } },
            }),
          ),
        }) as any,
        defaultValue: { on: 1, k: 1, b: { l: [{ p: 1, r: 0 }] } },
      }) as unknown as FieldNode;
  expect(root.outputValue).toEqual({
    on: 1,
    k: 1,
    b: { l: [{ p: 1, s: 7, z: 1, r: 0 }] },
  });
  root.setValue({ on: 2, k: 0 }, SetValueOption.Merge);
  root.setValue({ on: 1 }, SetValueOption.Merge);
  expect(root.outputValue).toEqual({
    on: 1,
    k: 0,
    b: { l: [{ p: 1, z: 1, r: 0 }] },
  });
});

/** The output is the answer of the Lean model. */
it('a rule gives its value to a row that a piece had declared before', () => {
  const inject = (value: unknown) => (value === 1 ? { '/l': [5, 6] } : undefined);
  const root = nodeFromJSONSchema({
        jsonSchema: object(
          { on: number, go: { ...number, controls: { inject } }, l: list() },
          piece('/on === 1', { l: { items: number } }),
        ) as any,
        defaultValue: { on: 1, l: [4] },
      }) as unknown as FieldNode;
  root.find('/on')!.setValue(0);
  root.find('/go')!.setValue(1);
  expect(root.outputValue).toEqual({ on: 0, go: 1, l: [5, 6] });
});
