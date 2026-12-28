import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** Addresses with undeclared names: two that share a first name, one inside an object and one below a name of a fragment. */
const PATHS = ['/m', '/k', '/deep/a', '/deep/b', '/o/m', '/q/m'];

/** One formula per address; each gives a number whatever it reads, so it always tells what it read last. */
const readers = Object.fromEntries(
  PATHS.map((path, index) => [
    `r${index}`,
    { ...number, controls: { derived: `(${path} ?? 0) + 1` } },
  ]),
);
const object = { type: 'object', properties: { x: number } } as const;

/** No condition: every declared field always shows. */
const plain: AuthoredSchema = {
  type: 'object',
  properties: { on: number, o: object, ...readers },
};
/** `o` shows while `on` is not 2, and a fragment declares `q` while `on` is 1. */
const conditional: AuthoredSchema = {
  type: 'object',
  properties: {
    on: number,
    o: { ...object, controls: { active: '../on !== 2' } },
    ...readers,
  },
  allOf: [{ controls: { active: './on === 1' }, properties: { q: object } }],
};

/** What the formula of an address has to give for an output. */
const readAll = (output: unknown): Record<string, number> =>
  Object.fromEntries(
    PATHS.map((path, index) => {
      const read = path
        .slice(1)
        .split('/')
        .reduce<unknown>((value, name) => (value as Record<string, unknown> | undefined)?.[name], output);
      return [`r${index}`, ((read as number | undefined) ?? 0) + 1];
    }),
  );

/**
 * Apply inputs and check every formula after each. A write of the whole form brings the last calculated values along,
 * because a formula whose reads stay the same leaves what is written to its field.
 */
const checkReaders = (schema: AuthoredSchema, inputs: readonly Input[]): void => {
  const { root } = replayInputs(schema, loaded, []);
  for (const input of [undefined, ...inputs]) {
    if (input && 'overwrite' in input) {
      const last = Object.entries(root.outputValue as object).filter(([name]) => name in readers);
      applyInput(root, { overwrite: { ...input.overwrite, ...Object.fromEntries(last) } });
    } else if (input) applyInput(root, input);
    expect(root.outputValue, JSON.stringify(input)).toMatchObject(readAll(root.outputValue));
  }
};

const loaded = { on: 0, m: 1, k: 2, deep: { a: 3, b: 4 }, o: { x: 1, m: 5 } };

/** Every way an undeclared key changes, each followed by a change of another key. */
const INPUTS: readonly Input[] = [
  { merge: { m: 11 } },
  { merge: { k: 12, deep: { a: 13 } } },
  { merge: { k: undefined } },
  { merge: { o: { m: 15 } } },
  { set: ['/o', { x: 2 }] },
  { set: ['/o', { m: 16 }] },
  { merge: { q: { m: 6 } } },
  { set: ['/on', 1] },
  { merge: { m: 21 } },
  { merge: { q: { m: 7 } } },
  { set: ['/on', 2] },
  { merge: { deep: { b: 24 } } },
  { set: ['/on', 0] },
  { overwrite: { on: 1, k: 32, deep: { a: 33 }, o: { m: 35 }, q: { x: 1, m: 36 } } },
  { overwrite: { on: 0, m: 41, deep: 5 } },
  { overwrite: {} },
  { merge: { m: 51, o: { m: 55 } } },
];

describe('a formula that reads an undeclared key', () => {
  it.each([
    ['without conditions', plain],
    ['with conditions', conditional],
  ])('reads what the form shows after every input, %s', (_title, schema) => {
    checkReaders(schema, INPUTS);
  });

  it.each<{ title: string; inputs: Input[] }>([
    { title: 'removes it', inputs: [{ merge: { m: undefined } }] },
    { title: 'replaces the form', inputs: [{ overwrite: { on: 0 } }] },
    { title: 'replaces the object', inputs: [{ set: ['/o', { x: 1 }] }] },
  ])('forgets the loaded value when the first input $title', ({ inputs }) => {
    checkReaders(plain, inputs);
  });

  // The Lean model gives these values.
  it('is calculated again when a loaded key that was removed comes back with the same value', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: { x: number, d: { ...number, controls: { derived: '../m + 1' } } },
    };
    const inputs: Input[] = [{ overwrite: { x: 1, d: 9 } }, { merge: { m: 5 } }];
    expect(replayInputs(schema, { x: 1, m: 5 }, inputs).outputs).toEqual([
      { x: 1, m: 5, d: 6 },
      { x: 1, d: 9 },
      { x: 1, m: 5, d: 6 },
    ]);
  });
});

/**
 * An object cannot read a list, so it has no value and nothing lies below it. The Lean model answers so for the list.
 * It reads the `0` of a path as a position alone, so the key follows the rule of every other undeclared key.
 */
it('reads a key named like a position in an object, and no row of a list the object holds', () => {
  const schema = {
    type: 'object',
    properties: {
      d: { type: 'object', properties: { k: number } },
      q: { ...number, default: 1, controls: { active: '/d/0 === 5' } },
      s: { ...number, controls: { derived: '/d/0' } },
    },
  } as AuthoredSchema;
  const inputs: Input[] = [{ set: ['/d', { 0: 5 }] }, { set: ['/d', [5]] }];
  expect(replayInputs(schema, { d: [5] }, inputs).outputs).toEqual([
    {},
    { d: { 0: 5 }, q: 1, s: 5 },
    // A formula that reads nothing leaves the last value in its field.
    { s: 5 },
  ]);
});

it('tells a condition that an undeclared zero changed its sign', () => {
  // A condition tells the two apart by dividing, so it has to be asked although they are equal.
  const schema: AuthoredSchema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: {
          probe: { ...number, default: 4, controls: { active: '1 / ../code < 0' } },
        },
      },
    },
  };
  const written = { box: { code: -0, other: 2 } };
  const { outputs } = replayInputs(schema, { box: { code: 0, other: 1 } }, [
    { overwrite: written },
  ]);
  expect(outputs[1]).toEqual(replayInputs(schema, written, []).outputs[0]);
  expect(outputs[1]).toEqual({ box: { ...written.box, probe: 4 } });
});

/** Declaring a name does not change what a path reads (DECISIONS.md). */
it.each([
  ['nobody declares', {}],
  ['the row declares', { '0': number }],
])('reads a name of a row that is a number and that %s', (_title, named) => {
  const { outputs } = replayInputs(
    {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: named } },
        read: { ...number, controls: { derived: '/rows/0/0 + 1' } },
      },
    } as AuthoredSchema,
    { rows: [{ '0': 5 }] },
    [{ merge: { rows: [{ '0': 6 }] } }],
  );
  expect(outputs).toEqual([
    { rows: [{ '0': 5 }], read: 6 },
    { rows: [{ '0': 6 }], read: 7 },
  ]);
});
