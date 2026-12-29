import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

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

/** Forms with a field or a key of the given name, which nothing gives a value unless the form says so. */
const CASES: Record<string, (name: string) => Case> = {
  'a rule gives an object with protected keys a portion for a hidden field': (name) => ({
    properties: {
      on: giveAtTwo({ '/b': { x: 1, [name]: 5 } }),
      k: number,
      b: {
        type: 'object',
        ...when('/on === 2'),
        properties: { x: number, [name]: { ...number, ...when('/k === 3') } },
      },
    },
    value: { on: 0, b: { x: 2, z: 1 } },
    inputs: [{ on: 2 }, { k: 3 }, { k: 1 }],
  }),
  'a rule gives such an object nothing for the hidden field': (name) => ({
    properties: {
      on: giveAtTwo({ '/b': { x: 1 } }),
      k: number,
      b: {
        type: 'object',
        ...when('/on === 2'),
        properties: { x: number, [name]: { ...number, ...when('/k === 3') } },
      },
    },
    value: { on: 0, b: { x: 2, z: 1 } },
    inputs: [{ on: 2 }, { k: 3 }],
  }),
  'an object is merged under a key that no field declares': (name) => ({
    properties: { b: { type: 'object', properties: { x: number } } },
    value: { b: { x: 2 } },
    inputs: [{ b: { [name]: { y: 1 } } }, { b: { [name]: { z: 2 } } }],
  }),
  'a whole object comes without the name of a piece that waits': (name) => ({
    properties: {
      on: number,
      b: {
        type: 'object',
        properties: { x: number },
        allOf: [{ ...when('/on === 1'), properties: { [name]: number } }],
      },
    },
    value: { on: 1, b: { x: 2, [name]: 7 } },
    inputs: [{ on: 0 }, { b: { x: 3 } }, { on: 1 }],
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

it.each(Object.entries(CASES))(
  'takes a name that every object inherits as any other name where %s',
  (_, create) => {
    const plain = play(create('plain'), 'plain');
    for (const name of ['toString', 'constructor', 'valueOf', 'hasOwnProperty'])
      expect(play(create(name), name), name).toEqual(plain);
  },
);
