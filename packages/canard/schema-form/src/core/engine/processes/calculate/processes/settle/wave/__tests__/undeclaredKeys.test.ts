import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** `p` shows while `on` is 1. */
const gated: AuthoredSchema = {
  type: 'object',
  properties: {
    on: number,
    p: { ...number, controls: { active: '/on === 1' } },
  },
};
/** `q` is declared only by a fragment that applies while `on` is 1. */
const fragment: AuthoredSchema = {
  type: 'object',
  properties: { on: number },
  allOf: [{ controls: { active: './on === 1' }, properties: { q: number } }],
};

describe('a value written to a hidden field', () => {
  it.each<{
    title: string;
    initial: unknown;
    inputs: Input[];
    outputs: unknown[];
  }>([
    {
      title:
        'is an undeclared key until the field opens, which then has no value',
      initial: { on: 0 },
      inputs: [{ merge: { p: 3 } }, { set: ['/on', 1] }, { set: ['/on', 0] }],
      outputs: [{ on: 0 }, { on: 0, p: 3 }, { on: 1 }, { on: 0 }],
    },
    {
      title: 'gives way to the original the field kept',
      initial: { on: 1, p: 7 },
      inputs: [{ set: ['/on', 0] }, { merge: { p: 8 } }, { set: ['/on', 1] }],
      outputs: [{ on: 1, p: 7 }, { on: 0 }, { on: 0, p: 8 }, { on: 1, p: 7 }],
    },
    {
      title: 'is the original of the field when the load brings it',
      initial: { on: 0, p: 4 },
      inputs: [{ set: ['/on', 1] }],
      outputs: [{ on: 0 }, { on: 1, p: 4 }],
    },
    {
      title: 'belongs to a field the same write hides',
      initial: { on: 1, p: 7 },
      inputs: [{ overwrite: { on: 0, p: 3 } }, { set: ['/on', 1] }],
      outputs: [{ on: 1, p: 7 }, { on: 0 }, { on: 1, p: 3 }],
    },
    {
      title: 'belongs to a field the same write shows',
      initial: { on: 0 },
      inputs: [{ merge: { on: 1, p: 3 } }],
      outputs: [{ on: 0 }, { on: 1, p: 3 }],
    },
  ])('$title', ({ initial, inputs, outputs }) => {
    expect(replayInputs(gated, initial, inputs).outputs).toEqual(outputs);
  });

  it('brings the rows of a list inside a kept row when the same write opens the outer list', () => {
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          on: number,
          rows: {
            type: 'array',
            controls: { active: '/on !== 1' },
            items: {
              type: 'object',
              properties: { sub: { type: 'array', items: { type: 'object' } } },
            },
          },
        },
      },
      {},
      [
        { merge: { on: 1, rows: [{}] } },
        { merge: { on: 3, rows: [{ sub: [{}] }] } },
      ],
    );
    expect(outputs[2]).toEqual({ on: 3, rows: [{ sub: [{}] }] });
  });

  it('is dropped by a loaded name when the fragment that declares it applies', () => {
    expect(
      replayInputs(fragment, { q: 4 }, [{ set: ['/on', 1] }]).outputs,
    ).toEqual([{ q: 4 }, { on: 1 }]);
  });

  it('does not survive a write of undefined to its object', () => {
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          on: number,
          o: {
            type: 'object',
            properties: {
              x: { type: 'string', controls: { active: '/on === 1' } },
            },
          },
        },
      },
      { on: 0, o: { x: '' } },
      [{ set: ['/o', undefined] }, { set: ['/on', 1] }],
    );
    expect(outputs).toEqual([{ on: 0 }, { on: 0 }, { on: 1 }]);
  });

  it('does not reach a field that a calculated value opens later in the same input', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: {
        x: number,
        on: { ...number, controls: { derived: '../x' } },
        p: { ...number, controls: { active: '/on === 1' } },
      },
    };
    expect(
      replayInputs(schema, { x: 0 }, [{ merge: { x: 1, p: 3 } }]).outputs,
    ).toEqual([
      { x: 0, on: 0 },
      { x: 1, on: 1 },
    ]);
    expect(
      replayInputs(schema, { x: 1, p: 7 }, [
        { set: ['/x', 0] },
        { merge: { x: 1, p: 3 } },
      ]).outputs,
    ).toEqual([
      { x: 1, on: 1, p: 7 },
      { x: 0, on: 0 },
      { x: 1, on: 1, p: 7 },
    ]);
  });
});

describe('a condition that reads an undeclared key', () => {
  it('is decided again when the object that holds the key opens and closes', () => {
    const { root, outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          a: number,
          o: {
            type: 'object',
            controls: { active: '/a > 0' },
            properties: {
              x: { ...number, controls: { active: '../y === undefined' } },
              y: { ...number, controls: { active: '../x === 1' } },
            },
          },
          seen: { ...number, default: 9, controls: { active: '/o/y === 0' } },
        },
      },
      { a: 3, o: { x: 2 } },
      [
        { merge: { o: { x: undefined, y: 0 } } },
        { set: ['/a', 0] },
        { set: ['/a', 2] },
      ],
    );
    expect(outputs).toEqual([
      { a: 3, o: { x: 2 } },
      { a: 3, o: { y: 0 }, seen: 9 },
      { a: 0 },
      { a: 2, o: { y: 0 }, seen: 9 },
    ]);
    expect(root.find('/o/x')).toBeNull();
  });

  it('is decided again when its row starts over', () => {
    const { root, outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { v: number },
              allOf: [
                {
                  controls: { active: './v === 3' },
                  properties: { w: number },
                },
                {
                  controls: { active: './w === 2' },
                  properties: { z: number },
                },
              ],
            },
          },
        },
      },
      { rows: [{ v: 1, w: 2, z: 5 }] },
      [
        { set: ['/rows', [{ v: 0, z: 6 }]] },
        { set: ['/rows', [{ w: 2, z: 7 }]] },
      ],
    );
    expect(outputs).toEqual([
      { rows: [{ v: 1, w: 2, z: 5 }] },
      { rows: [{ v: 0, z: 6 }] },
      { rows: [{ w: 2, z: 7 }] },
    ]);
    expect(root.find('/rows/0/z')?.value).toBe(7);
  });

  it('is decided again when an equal row gives the key to the field that declares it', () => {
    const { root, outputs } = replayInputs(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            m: number,
            v: { ...number, controls: { active: '../m === 1' } },
          },
          allOf: [
            {
              controls: { active: './v === undefined' },
              properties: { w: { ...number, default: 6 } },
            },
          ],
        },
      },
      [{ m: 0, w: 5 }],
      [{ set: ['/0', { v: 0 }] }, { set: ['', [{ v: 0 }]] }],
    );
    expect(outputs.slice(1)).toEqual([[{ v: 0 }], [{ w: 6 }]]);
    expect(root.find('/0/w')).not.toBeNull();
  });
});

/** Forms whose two readers name `a/b` and the `b` inside `a`, in either order. */
it.each([
  ['a/b first', ['escaped', 'nested']],
  ['the nested b first', ['nested', 'escaped']],
])('tells a key with a slash from a nested key, with %s', (_title, order) => {
  const pointers: Record<string, string> = {
    escaped: '/a~1b',
    nested: '/a/b',
  };
  const read = (declare: (pointer: string) => object): AuthoredSchema => ({
    type: 'object',
    properties: Object.fromEntries(
      order.map((name) => [name, { ...number, ...declare(pointers[name]) }]),
    ),
  });
  const data = { 'a/b': 1, a: { b: 2 } };
  const derived = read((pointer) => ({ controls: { derived: pointer } }));
  expect(replayInputs(derived, data, []).outputs).toEqual([
    { ...data, escaped: 1, nested: 2 },
  ]);
  const active = read((pointer) => ({
    default: 9,
    controls: { active: pointer + ' === 1' },
  }));
  expect(replayInputs(active, data, []).outputs).toEqual([
    { ...data, escaped: 9 },
  ]);
});
