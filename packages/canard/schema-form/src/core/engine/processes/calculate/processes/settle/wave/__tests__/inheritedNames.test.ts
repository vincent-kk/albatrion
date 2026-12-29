import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

/** Names that a plain object answers to without holding them. */
const INHERITED = [
  'constructor',
  'toString',
  'valueOf',
  'hasOwnProperty',
  'isPrototypeOf',
  '__proto__',
];
const number = { type: 'number' };
const when = (active: string) => ({ controls: { active } });
/** The handler of `on` writes once `on` is 2. */
const giveAtTwo = (write: object) => ({
  ...number,
  controls: { inject: (value: unknown) => (value === 2 ? write : undefined) },
});
interface Case {
  readonly properties: object;
  readonly value: object;
  readonly inputs: readonly object[];
}

/** The object `b` with a field of the name, which shows while `k` is 3 and the object itself while `on` is not 0. */
const holding = (name: string) => ({
  type: 'object',
  ...when('/on !== 0'),
  properties: { x: number, [name]: { ...number, ...when('/k === 3') } },
});
/** The field is hidden while its object is written, or shown. */
const STATES = { hidden: 1, shown: 3 };

/** Forms with a field or a key of the given name, which nothing gives a value unless the form says so. */
const CASES: Record<string, (name: string, k: number) => Case> = {
  'a rule gives an object with protected keys a portion for it': (name, k) => ({
    properties: { on: giveAtTwo({ '/b': { x: 1, [name]: 5 } }), k: number, b: holding(name) },
    value: { on: 0, k, b: { x: 2, z: 1 } },
    inputs: [{ on: 2 }, { k: 3 }, { k: 1 }],
  }),
  'a rule gives such an object nothing for it': (name, k) => ({
    properties: { on: giveAtTwo({ '/b': { x: 1 } }), k: number, b: holding(name) },
    value: { on: 0, k, b: { x: 2, z: 1 } },
    inputs: [{ on: 2 }, { k: 3 }, { k: 1 }],
  }),
  'a rule writes to it by its address': (name, k) => ({
    properties: { on: giveAtTwo({ [`/b/${name}`]: 5 }), k: number, b: holding(name) },
    value: { on: 0, k, b: { x: 2, z: 1 } },
    inputs: [{ on: 2 }, { k: 3 }, { k: 1 }],
  }),
  'a formula and a condition read it': (name, k) => ({
    properties: {
      on: number,
      k: number,
      b: holding(name),
      d: { ...number, controls: { derived: `/b/${name} === undefined ? 1 : 2` } },
      c: { ...number, default: 4, ...when(`/b/${name} === 7`) },
    },
    value: { on: 1, k, b: { x: 2 } },
    inputs: [{ b: { x: 3 } }, { b: { [name]: 7 } }, { k: 3 }, { k: 1 }],
  }),
  'its object is loaded with it and written without it': (name, k) => ({
    properties: { on: number, k: number, b: holding(name) },
    value: { on: 1, k, b: { x: 2, [name]: 7 } },
    inputs: [{ b: { x: 3 } }, { on: 0 }, { on: 1 }, { k: 3 }],
  }),
  'only a piece that waits offers it, and a whole object comes': (name, k) => ({
    properties: {
      k: number,
      b: {
        type: 'object',
        properties: { x: number },
        allOf: [{ ...when('/k === 3'), properties: { [name]: number } }],
      },
    },
    value: { k, b: { x: 2, [name]: 7 } },
    inputs: [{ k: 1 }, { b: { x: 3 } }, { k: 3 }],
  }),
  'no field declares it and its object is merged': (name, k) => ({
    properties: { k: number, b: { type: 'object', properties: { x: number } } },
    value: { k, b: { x: 2 } },
    inputs: [{ b: { [name]: { y: 1 } } }, { b: { [name]: { z: 2 } } }],
  }),
};

/** Play a form and tell what it shows after each input, with the name written as `NAME`. */
function play({ properties, value, inputs }: Case, name: string): string[] {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties } as AuthoredSchema,
    defaultValue: value as never,
  }) as FieldNode;
  const show = () => JSON.stringify(root.value).split(name).join('NAME');
  return [
    show(),
    ...inputs.map((input) => {
      root.setValue(input as never, SetValueOption.Merge);
      return show();
    }),
  ];
}

describe.each(Object.entries(STATES))('a field that is %s at first', (_, k) => {
  it.each(Object.entries(CASES))(
    'has a name that every object inherits as any other name where %s',
    (__, create) => {
      const plain = play(create('plain', k), 'plain');
      for (const name of INHERITED)
        expect(play(create(name, k), name), name).toEqual(plain);
    },
  );
});
