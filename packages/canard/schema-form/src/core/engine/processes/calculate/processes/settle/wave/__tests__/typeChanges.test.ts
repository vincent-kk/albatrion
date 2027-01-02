import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const list = { type: 'array', items: number };
/** `z` is a field only while `k` is 1. */
const record = {
  type: 'object',
  properties: { k: number },
  allOf: [{ controls: { active: './k === 1' }, properties: { z: number } }],
};
/** `v` has the first type while `mode` is 0 and the second while it is 1. */
const switching = (first: object, second: object) =>
  ({
    type: 'object',
    properties: { mode: number },
    allOf: [first, second].map((v, mode) => ({
      controls: { active: `./mode === ${mode}` },
      properties: { v },
    })),
  }) as AuthoredSchema;

const turn = (mode: number): Input => ({ set: ['/mode', mode] });

/** Every result is the answer of the Lean model. */
describe('a field that shows another type for a while', () => {
  it.each<[string, AuthoredSchema, Input[], unknown, unknown]>([
    [
      'keeps the keys of its object',
      switching(record, number),
      [],
      { k: 0, z: 5 },
      { k: 0, z: 5 },
    ],
    ['keeps the rows of its list', switching(list, number), [], [1, 2], [1, 2]],
    [
      'loses them when the other type is written',
      switching(record, number),
      [{ set: ['/v', 7] }],
      { k: 0, z: 5 },
      undefined,
    ],
  ])('%s', (_title, schema, between, v, result) => {
    const inputs = [turn(1), ...between, turn(0)];
    const { outputs } = replayInputs(schema, { mode: 0, v }, inputs);
    expect(outputs.at(-1)).toEqual({
      mode: 0,
      ...(result !== undefined && { v: result }),
    });
  });

  it('keeps both the original and the key of a hidden field', () => {
    const z = { ...number, controls: { active: '../k === 1' } };
    const object = { type: 'object', properties: { k: number, z } };
    const { outputs } = replayInputs(
      switching(object, number),
      { mode: 0, v: { k: 0, z: 5 } },
      [{ merge: { v: { z: 7 } } }, turn(1), turn(0), { set: ['/v/k', 1] }],
    );
    expect(outputs.slice(3)).toEqual([
      { mode: 0, v: { k: 0, z: 7 } },
      { mode: 0, v: { k: 1, z: 5 } },
    ]);
  });
});

describe('a value that arrives under another type', () => {
  const loaded: [string, object, unknown, unknown][] = [
    ['an object', record, { k: 0, z: 5 }, { z: 5 }],
    ['a list', list, [1, 2], [undefined, undefined]],
    [
      'an object without conditions',
      { type: 'object', properties: { k: number } },
      { k: 0, q: 1 },
      { q: 1 },
    ],
  ];

  it.each(loaded)(
    'gives nothing in %s to the fields of its type',
    (_title, type, v, result) => {
      const schema = switching(type, number);
      const byLoad = replayInputs(schema, { mode: 1, v }, [turn(0)]);
      expect(byLoad.outputs[1]).toEqual({ mode: 0, v: result });
      const byMerge = replayInputs(schema, { mode: 1 }, [
        { merge: { v } },
        turn(0),
      ]);
      expect(byMerge.outputs[2]).toEqual({ mode: 0, v: result });
    },
  );
});

/** The text cannot read the loaded object and takes its default. The Lean model gives this value. */
it('keeps no field of an object that a default of another type replaced', () => {
  const schema = switching(
    { type: 'object', properties: { p: number } },
    { type: 'string', default: 'd' },
  );
  const v = { p: 5, q: 3 };
  const { outputs } = replayInputs(schema, { mode: 1, v }, [
    { merge: { v } },
    turn(0),
  ]);
  expect(outputs).toEqual([
    { mode: 1, v: 'd' },
    { mode: 1 },
    { mode: 0, v: { q: 3 } },
  ]);
});

/** Every result is the answer of the Lean model. The object takes the default of `v` in place of the list. */
it.each<[string, Input[], object]>([
  ['at once', [], { v: 7 }],
  ['once its object is written', [{ merge: { d: { w: 1 } } }], { v: 7, w: 1 }],
])(
  'keeps the default an object took in place of a list through a conflict of types, %s',
  (_title, between, d) => {
    const shown = (active: string, type: object) => ({
      controls: { active },
      properties: { d: type },
    });
    const holding = (v: object) => ({ type: 'object', properties: { v } });
    const { root, outputs } = replayInputs(
      {
        type: 'object',
        properties: { on: number, m: number },
        allOf: [
          shown('/on === 1', holding({ ...number, default: 7 })),
          shown('/on === 2', list),
          shown('/m === 1', holding({ type: 'string' })),
        ],
      } as AuthoredSchema,
      {},
      [{ merge: { on: 1, d: [2] } }, ...between],
    );
    expect(outputs[1]).toEqual({ on: 1, d: { v: 7 } });
    expect(() => root.find('/m')!.setValue(1)).toThrow('conflict');
    root.find('/m')!.setValue(2);
    expect(root.outputValue).toEqual({ on: 1, m: 2, d });
  },
);

/** Every result is the answer of the Lean model. `q` is a field that shows only while `p` is 6. */
describe('an object written while its address shows another type', () => {
  const q = { ...number, controls: { active: '../p === 6' } };
  const schema = switching(
    { type: 'object', properties: { p: number, q } },
    { type: 'string' },
  );
  const held = { mode: 0, v: { p: 5, q: 3, x: 1 } };
  const show: Input = { set: ['/v/p', 6] };

  it.each<[string, object, Input[], unknown[]]>([
    [
      'merges with the keys of the object and leaves its fields alone',
      held,
      [turn(1), { merge: { v: { p: 7, q: 8, y: 2 } } }, turn(0), show],
      [
        { p: 5, q: 8, x: 1, y: 2 },
        { p: 6, q: 3, x: 1, y: 2 },
      ],
    ],
    [
      'replaces the keys when it is written whole',
      held,
      [turn(1), { overwrite: { mode: 1, v: { q: 8 } } }, turn(0), show],
      [
        { p: 5, q: 8 },
        { p: 6, q: 3 },
      ],
    ],
    [
      'merges with an object loaded there',
      { ...held, mode: 1 },
      [{ merge: { v: { y: 2 } } }, turn(0), show],
      [
        { q: 3, x: 1, y: 2 },
        { p: 6, x: 1, y: 2 },
      ],
    ],
    [
      'gives a field its value when the same input shows it',
      { mode: 1, v: 'a' },
      [{ overwrite: { mode: 0, v: { p: 7, q: 8 } } }, show],
      [{ p: 7 }, { p: 6, q: 8 }],
    ],
    [
      'ends with everything below it when it is left out',
      held,
      [turn(1), { overwrite: { mode: 1 } }, turn(0), show],
      [undefined, { p: 6 }],
    ],
  ])('%s', (_title, initial, inputs, results) => {
    const { outputs } = replayInputs(schema, initial, inputs);
    expect(outputs.slice(-2)).toEqual(
      results.map((v) => ({ mode: 0, ...(v !== undefined && { v }) })),
    );
  });

  it('keeps its keys under a list as well', () => {
    const { outputs } = replayInputs(
      switching({ type: 'object', properties: { p: number, q } }, list),
      held,
      [turn(1), { merge: { v: { q: 8, y: 2 } } }, turn(0)],
    );
    expect(outputs[3]).toEqual({ mode: 0, v: { p: 5, q: 8, x: 1, y: 2 } });
  });

  it.each([
    ['the list first', [2, 0]],
    ['the object first', [0, 2]],
  ])(
    'keeps what a merge does not name while the address is hidden, with %s',
    (_title, order) => {
      const c = [list, { type: 'object', properties: { p: number } }];
      const allOf = [
        { controls: { active: '/mode === 2' }, properties: { c: c[0] } },
        { controls: { active: '/mode === 3' }, properties: { c: c[1] } },
      ];
      const { outputs } = replayInputs(
        {
          type: 'object',
          properties: { mode: number },
          allOf: order[0] ? allOf : allOf.reverse(),
        } as AuthoredSchema,
        { mode: 3, c: { p: 1, x: 2 } },
        [turn(0), { merge: { mode: 3, c: { y: 3 } } }],
      );
      expect(outputs.slice(1)).toEqual([
        { mode: 0 },
        { mode: 3, c: { p: 1, x: 2, y: 3 } },
      ]);
    },
  );

  it('keeps its keys when the same input shows the other type', () => {
    const shown = [
      { type: 'number' },
      { type: 'object', properties: { p: number, q } },
    ].map((v, index) => ({
      controls: { active: `/mode === ${index + 1}` },
      properties: { v },
    }));
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: { mode: number },
        allOf: shown,
      } as AuthoredSchema,
      { mode: 0 },
      [{ overwrite: { mode: 1, v: { q: 3 } } }, turn(2)],
    );
    expect(outputs[2]).toEqual({ mode: 2, v: { q: 3 } });
  });

  it.each([
    ['an object', {}, { type: 'object', properties: { p: number } }, list],
    ['a list', [], list, { type: 'object', properties: { p: number } }],
  ])(
    'shows no value once %s beside another container is cleared',
    (_title, v, first, second) => {
      const { root } = replayInputs(
        switching(first, second),
        { mode: 0, v },
        [],
      );
      expect(root.find('/v')!.value).toEqual(v);
      root.find('/v')!.setValue(undefined);
      expect(root.find('/v')!.value).toBeUndefined();
    },
  );

  it('ends an unread text when its object is written without it', () => {
    const w = [number, { type: 'string' }].map((type, mode) => ({
      controls: { active: `/mode === ${mode}` },
      properties: { w: type },
    }));
    const b = { type: 'object', properties: {}, allOf: w };
    const { outputs } = replayInputs(
      { type: 'object', properties: { mode: number, b } } as AuthoredSchema,
      { mode: 0, b: { w: 'text', x: 3 } },
      [{ overwrite: { mode: 0, b: { x: 3 } } }, turn(1)],
    );
    expect(outputs[2]).toEqual({ mode: 1, b: { x: 3 } });
  });
});
