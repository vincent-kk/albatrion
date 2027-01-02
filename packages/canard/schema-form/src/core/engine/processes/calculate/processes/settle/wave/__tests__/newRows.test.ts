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
/** A list whose rows declare `v` while `active` holds. */
const listDeclaring = (active: string) => ({
  type: 'array' as const,
  items: {
    type: 'object' as const,
    properties: { k: number },
    allOf: [{ controls: { active }, properties: { v: number } }],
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

/** Rows whose `w` belongs to a fragment that applies while the row has no `v`. */
const spareRows = {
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

  it('keeps the value of a fragment in a row two lists below it', () => {
    const { outputs } = replayInputs(
      {
        type: 'array',
        items: { type: 'object', properties: { outer: nested } },
      },
      [],
      [{ push: ['', { outer: [{ inner: [row] }] }] }],
    );
    // The Lean model gives this value.
    expect(outputs[1]).toEqual([{ outer: [{ inner: [row] }] }]);
  });

  it.each<[string, Input]>([
    ['a longer list', { set: ['/rows', [{ mode: 1, v: 4 }]] }],
    ['push', { push: ['/rows', { mode: 1, v: 4 }] }],
  ])(
    'reads its own data in a list that has a condition itself: %s',
    (_title, input) => {
      const { outputs } = replayInputs(
        {
          type: 'object',
          properties: {
            on: number,
            rows: { ...rowList({}), controls: { active: '../on !== 1' } },
          },
        },
        { rows: [] },
        [input],
      );
      expect(outputs[1]).toEqual({ rows: [{ mode: 1, v: 4 }] });
    },
  );

  it('first shows a field to which only an undecided fragment adds a condition', () => {
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          on: number,
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { m: number, v: number },
              allOf: [
                {
                  controls: { active: './m === 1' },
                  properties: { w: number },
                },
                {
                  controls: { active: './v === undefined' },
                  properties: { m: { controls: { active: '/on !== 1' } } },
                },
              ],
            },
          },
        },
      },
      { rows: [] },
      [{ push: ['/rows', { m: 1, w: 3 }] }],
    );
    expect(outputs[1]).toEqual({ rows: [{ m: 1, w: 3 }] });
  });

  it.each<[string, unknown, (row: unknown) => Input]>([
    ['added', [], (added) => ({ push: ['', added] })],
    ['replaced', [{ sub: [] }], (added) => ({ set: ['', [added]] })],
  ])(
    'keeps the undeclared keys of the rows inside a row that is %s',
    (_title, initial, write) => {
      const added = { m: 3, sub: [{ m: 0, v: 2, w: 0 }] };
      const { outputs } = replayInputs(
        {
          type: 'array',
          items: { type: 'object', properties: { m: number, sub: spareRows } },
        },
        initial,
        [write(added)],
      );
      expect(outputs[1]).toEqual([added]);
    },
  );
});

describe('a row that was there before', () => {
  it('keeps an undeclared key when another row pushes it back', () => {
    const { outputs } = replayInputs(
      spareRows,
      [{ v: 1, w: 0 }],
      [{ insert: ['', 0, { m: 2 }] }],
    );
    expect(outputs[1]).toEqual([{ m: 2 }, { v: 1, w: 0 }]);
  });

  it('gives a key to the field of a fragment that applies until the object it brings in place of a number is read', () => {
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { k: number },
              allOf: [
                {
                  controls: { active: './k === 1' },
                  properties: { p: number },
                },
                {
                  controls: { active: './k === 2' },
                  properties: {
                    p: {
                      type: 'object',
                      properties: { h: number },
                      allOf: [
                        {
                          controls: { active: './h !== 1' },
                          properties: { g: number },
                        },
                      ],
                    },
                  },
                },
              ],
            },
          },
        },
      },
      {
        rows: [
          { k: 1, p: 3 },
          { k: 2, p: { h: 1, g: 5 } },
        ],
      },
      [{ remove: ['/rows', 0] }],
    );
    expect(outputs[1]).toEqual({ rows: [{ k: 2, p: { h: 1 } }] });
  });

  it('does not get its undeclared keys back when a child is written after a clear', () => {
    const { outputs } = replayInputs(
      spareRows,
      [{ v: 1, w: 0 }],
      [{ set: ['/0', undefined] }, { set: ['/0/v', 2] }],
    );
    expect(outputs[2]).toEqual([{ v: 2 }]);
  });

  it('is read through the declarations of the position it moves to', () => {
    const { root, outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          mode: number,
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { name: { type: 'string' }, age: number },
              allOf: [
                {
                  controls: { active: './name === undefined' },
                  properties: {
                    name: { controls: { active: '/mode !== 1' } },
                  },
                },
              ],
            },
          },
        },
      },
      { mode: 1, rows: [{ age: 1 }, { name: 'b', age: 3 }, { age: 5 }] },
      [{ insert: ['/rows', 0, undefined] }],
    );
    expect(root.find('/rows/2/name')).toBeNull();
    expect(outputs[1]).toEqual({
      mode: 1,
      rows: [{}, { age: 1 }, { age: 3 }, { age: 5 }],
    });
  });

  it('stores the rows an input writes while it turns their list off', () => {
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          on: number,
          rows: {
            type: 'array',
            items: number,
            controls: { active: '../on === 1' },
          },
        },
      },
      { on: 1, rows: [2] },
      [{ merge: { on: 0, rows: [3] } }, { set: ['/on', 1] }],
    );
    expect(outputs.slice(1)).toEqual([{ on: 0 }, { on: 1, rows: [3] }]);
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

  it('takes its layout from the first form when the list below it appears with a default', () => {
    // `k` takes its default after `l` showed, so the row of `l` never declared `v` as it was read.
    const { outputs } = replayInputs(
      {
        type: 'object',
        properties: {
          on: number,
          r: {
            type: 'array',
            items: {
              type: 'object',
              properties: { k: { ...number, default: 1 } },
              allOf: [
                {
                  controls: { active: './k === 1' },
                  properties: { l: listDeclaring('/on !== 1') },
                },
                {
                  controls: { active: './k === undefined' },
                  properties: { l: listDeclaring('/on === 1') },
                },
              ],
            },
          },
        },
      },
      { on: 0, r: [{ l: [{ k: 1, v: 5 }] }] },
      [],
    );
    expect(outputs).toEqual([{ on: 0, r: [{ k: 1, l: [{ k: 1 }] }] }]);
  });

  /**
   * An input that shows a list with a default; what it writes beside the list makes its conditions read a copy. The
   * hidden list stays a key of the form, which the output shows.
   */
  it.each([
    ['alone', {}],
    ['beside a list that grows', { grown: [{ x: 1 }, { x: 2 }] }],
    ['beside rows of a hidden list', { hidden: [{ x: 2 }] }],
  ])(
    'reads no value of a row of a default until the row shows, %s',
    (_, beside) => {
      const items = (more: object) => ({
        type: 'object' as const,
        properties: { x: number },
        ...more,
      });
      const { outputs } = replayInputs(
        {
          type: 'object',
          properties: {
            on: number,
            grown: {
              type: 'array',
              items: items({
                allOf: [
                  {
                    controls: { active: './x === 1' },
                    properties: { q: number },
                  },
                ],
              }),
            },
            hidden: {
              type: 'array',
              items: items({}),
              controls: { active: '../on === 5' },
            },
            s: {
              type: 'array',
              default: [{ t: 1 }],
              controls: { active: '../on === 1' },
              items: {
                type: 'object',
                properties: { t: number },
                allOf: [
                  {
                    controls: { active: './t !== 1' },
                    properties: {
                      w: { ...number, controls: { derived: '../t + 1' } },
                    },
                  },
                ],
              },
            },
          },
        },
        { on: 0 },
        [{ merge: { on: 1, ...beside } }, { set: ['/s/0/t', 2] }],
      );
      // The row shows a step after its list. Until then its condition reads no `t`, so the fragment calculates `w` once,
      // and the field that returns keeps that value. The Lean model gives these values.
      expect(outputs[1]).toEqual({ on: 1, ...beside, s: [{ t: 1 }] });
      expect(outputs[2]).toEqual({ on: 1, ...beside, s: [{ t: 2, w: 2 }] });
    },
  );
});

/** A form whose fragment for `on` 1 declares `shown` and a list `M`, and whose fragment for `on` 2 a number `d`. */
const showing = (shown: Record<string, object>): AuthoredSchema => ({
  type: 'object',
  properties: { on: number },
  allOf: [
    {
      controls: { active: '/on === 1' },
      properties: {
        ...shown,
        M: {
          type: 'array',
          items: { type: 'object', properties: { p: number } },
        },
      },
    },
    { controls: { active: '/on === 2' }, properties: { d: number } },
  ],
});
/** A list whose rows tell whether they read `x`, which appears with a default beside the list. */
const tellingRows = {
  type: 'array',
  items: {
    type: 'object',
    allOf: [
      {
        controls: { active: '/x === undefined' },
        properties: { g: { type: 'string', default: 'early' } },
      },
      {
        controls: { active: '/x !== undefined' },
        properties: { g: { type: 'string', default: 'late' } },
      },
    ],
  },
} as const;
const shownNumber = { ...number, default: 1 };

/** The first form an input is read on had nothing of these rows. The Lean model gives the values. */
describe('a row the form before the input had nothing of', () => {
  it.each([
    ['alone', {}],
    ['beside rows of another hidden list', { M: [{ p: 1 }] }],
  ])(
    'shows a step after its list when a default brings it, %s',
    (_, beside) => {
      const { outputs } = replayInputs(
        showing({ x: shownNumber, L: { ...tellingRows, default: [{}] } }),
        { on: 0 },
        [{ merge: { on: 1, ...beside } }],
      );
      expect(outputs[1]).toEqual({
        on: 1,
        x: 1,
        L: [{ g: 'late' }],
        ...beside,
      });
    },
  );

  it('shows a step after its list when the list replaces a number', () => {
    const { outputs } = replayInputs(
      showing({ x: shownNumber, d: tellingRows }),
      { on: 2, d: 3 },
      [{ merge: { on: 1, d: [{}] } }],
    );
    expect(outputs[1]).toEqual({ on: 1, x: 1, d: [{ g: 'late' }] });
  });

  it('loses a value only fragments declare when an object with its list replaces a number', () => {
    const list = {
      type: 'array',
      items: {
        type: 'object',
        properties: { t: number },
        allOf: [
          {
            controls: { active: './t === undefined' },
            properties: { v: number },
          },
          {
            controls: { active: './t !== undefined' },
            properties: { v: number },
          },
        ],
      },
    };
    const { outputs } = replayInputs(
      showing({ d: { type: 'object', properties: { k: list } } }),
      { on: 2, d: 3 },
      [{ merge: { on: 1, d: { k: [{ t: 1, v: 4 }] }, M: [{ p: 1 }] } }],
    );
    expect(outputs[1]).toEqual({ on: 1, d: { k: [{ t: 1 }] }, M: [{ p: 1 }] });
  });
});
