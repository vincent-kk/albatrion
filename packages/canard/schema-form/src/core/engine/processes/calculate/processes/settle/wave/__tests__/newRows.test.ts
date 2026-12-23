import { describe, expect, it } from 'vitest';

import { isArrayNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
/** A list whose field `v` belongs to a fragment that applies while `mode` is 1. */
const rowList = (mode: object) => ({
  type: 'array' as const,
  items: {
    type: 'object' as const,
    properties: { mode: { ...number, ...mode } },
    allOf: [
      { controls: { active: './mode === 1' }, properties: { v: number } },
    ],
  },
});
/** A form that holds such a list. */
const rowsWith = (mode: object): AuthoredSchema => ({
  type: 'object',
  properties: { rows: rowList(mode) },
});
const row = { mode: 1, v: 3 };
/** Rows that hold such a list themselves. */
const nested = {
  type: 'array',
  items: {
    type: 'object',
    properties: { inner: rowList({}) },
  },
} satisfies AuthoredSchema;

describe('a row an input adds', () => {
  it.each<[string, unknown, Input, unknown]>([
    ['push', [], { push: ['/rows', row] }, [row]],
    [
      'insert at the end',
      [{ mode: 0 }],
      { insert: ['/rows', 1, row] },
      [{ mode: 0 }, row],
    ],
    [
      'a longer list',
      [{ mode: 0 }],
      { set: ['/rows', [row, row]] },
      [row, row],
    ],
  ])(
    'reads its conditions from its own data: %s',
    (_title, rows, input, result) => {
      const { outputs, root } = replayInputs(rowsWith({}), { rows }, [input]);
      expect(outputs[1]).toEqual({ rows: result });
      const index = (result as unknown[]).length - 1;
      expect(root.find('/rows/' + index + '/v')?.value).toBe(3);
    },
  );

  it('drops the value of a field that its own default opens after the first wave', () => {
    const { outputs, root } = replayInputs(
      rowsWith({ default: 1 }),
      { rows: [{ v: 3 }] },
      [{ push: ['/rows', { v: 4 }] }],
    );
    expect(outputs).toEqual([
      { rows: [{ mode: 1 }] },
      { rows: [{ mode: 1 }, { mode: 1 }] },
    ]);
    expect(root.find('/rows/1/v')).not.toBeNull();
  });

  it('keeps the value of a field that its own condition hides as the original', () => {
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                on: number,
                v: { ...number, controls: { active: '../on === 1' } },
              },
            },
          },
        },
      },
      { rows: [] },
      [{ push: ['/rows', { on: 0, v: 3 }] }, { set: ['/rows/0/on', 1] }],
    );
    expect(outputs.slice(1)).toEqual([
      { rows: [{ on: 0 }] },
      { rows: [{ on: 1, v: 3 }] },
    ]);
  });

  it('never opens a branch its data does not select', () => {
    const { root } = replayInputs(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { kind: { type: 'string' } },
              oneOf: [
                {
                  controls: { active: './kind === "a"' },
                  properties: { a: { type: 'string', default: 'A' } },
                },
                {
                  controls: { active: './kind !== "a"' },
                  properties: { b: { type: 'string', default: 'B' } },
                },
              ],
            },
          },
        },
      },
      { rows: [{ kind: 'a' }] },
      [
        { push: ['/rows', { kind: 'a' }] },
        { insert: ['/rows', 0, { kind: 'a' }] },
        { set: ['/rows', Array.from({ length: 5 }, () => ({ kind: 'a' }))] },
      ],
    );
    expect(root.outputValue).toEqual({
      rows: Array.from({ length: 5 }, () => ({ kind: 'a', a: 'A' })),
    });
    // A default of the other branch would stay behind as a hidden source.
    expect(root.inactiveValues).toEqual([]);
  });

  it.each<[string, unknown, Input, unknown]>([
    [
      'an inserted row',
      [{ inner: [] }],
      { insert: ['', 0, { inner: [row] }] },
      [{ inner: [row] }, {}],
    ],
    [
      'a replaced row that had none',
      [{ inner: [] }],
      { set: ['', [{ inner: [row] }]] },
      [{ inner: [row] }],
    ],
    [
      'a replaced row that had fewer',
      [{ inner: [{ mode: 0 }] }],
      { set: ['', [{ inner: [row, { mode: 1, v: 4 }] }]] },
      [{ inner: [row, { mode: 1, v: 4 }] }],
    ],
  ])('keeps the values of rows inside %s', (_title, initial, input, output) => {
    expect(replayInputs(nested, initial, [input]).outputs[1]).toEqual(output);
  });
});

describe('a row that was there before', () => {
  /** `w` belongs to a fragment that applies while the row has no `v`. */
  const schema: AuthoredSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: { m: number, v: number },
      allOf: [
        {
          controls: { active: './v === undefined' },
          properties: { w: number },
        },
      ],
    },
  };

  it('keeps an undeclared key when another row pushes it back', () => {
    const { outputs } = replayInputs(
      schema,
      [{ v: 1, w: 0 }],
      [{ insert: ['', 0, { m: 2 }] }],
    );
    expect(outputs[1]).toEqual([{ m: 2 }, { v: 1, w: 0 }]);
  });

  it('does not get its undeclared keys back when a child is written after a clear', () => {
    const { outputs } = replayInputs(
      schema,
      [{ v: 1, w: 0 }],
      [{ set: ['/0', undefined] }, { set: ['/0/v', 2] }],
    );
    expect(outputs[2]).toEqual([{ v: 2 }]);
  });

  it.each(['pop', 'clear', 'remove'] as const)(
    'stays without a value when %s is called on its empty list',
    (verb) => {
      const { root } = replayInputs(nested, [undefined], []);
      const list = root.find('/0/inner');
      if (!isArrayNode(list)) throw new Error('Expected an array');
      if (verb === 'remove') list.remove(0);
      else list[verb]();
      expect(root.find('/0')?.source).toBeUndefined();
      expect(root.outputValue).toEqual([undefined]);
    },
  );
});
