import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const names = { properties: { x: number } };
const rows = { items: number };
const when = (g: number, p: object) => ({
  controls: { active: `./g === ${g}` },
  properties: { p },
});

/** Open a form whose handler on `w` gives what the table says for its value, and tell the output after each value of `w`. */
const run = (
  pieces: object[],
  initial: object,
  writes: Record<number, object>,
  values: number[],
) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        g: number,
        w: {
          ...number,
          controls: { inject: (value: number) => writes[value] },
        },
      },
      allOf: pieces,
    } as AuthoredSchema,
    defaultValue: { w: 0, ...initial },
  }) as FieldNode;
  return values.map((value) => {
    root.find('/w')!.setValue(value as never);
    return (root.outputValue as { p?: unknown }).p;
  });
};

describe('a value that a handler gives as it turns the conditions of the field', () => {
  // The names always apply, and the type of another field hides them until the turn.
  it.each<[string, unknown, object]>([
    ['a list where a number shows', [9], number],
    ['null where a number shows', null, number],
    ['a number where a list shows', 9, { type: 'array', ...rows }],
  ])(
    'goes behind the original of a name that returns: %s',
    (_, given, shown) => {
      const pieces = [{ properties: { p: names } }, when(0, shown)];
      const writes = { 1: { '/p': given, '/g': 1 } };
      expect(run(pieces, { g: 0, p: { x: 7 } }, writes, [1])).toEqual([
        { x: 7 },
      ]);
    },
  );

  it('stays where the field that shows reads it', () => {
    const pieces = [{ properties: { p: names } }, when(0, number)];
    const writes = { 1: { '/p': 9, '/g': 1 } };
    expect(run(pieces, { g: 0, p: { x: 7 } }, writes, [1])).toEqual([9]);
  });

  it.each<[string, unknown, object[]]>([
    ['null', null, []],
    ['a list', [9], [{ properties: { p: rows } }]],
  ])('goes behind an original that lies deeper: %s', (_, given, others) => {
    const deep = {
      properties: { x: { type: 'object', properties: { u: number } } },
    };
    const pieces = [when(1, deep), when(0, number), ...others];
    const writes = { 1: { '/g': 0 }, 2: { '/p': given, '/g': 1 } };
    expect(run(pieces, { g: 1, p: { x: { u: 1 } } }, writes, [1, 2])).toEqual([
      undefined,
      { x: { u: 1 } },
    ]);
  });

  it('belongs to the list itself where no declaration gave it rows as the wave started', () => {
    const pieces = [
      when(1, { type: 'object', ...names }),
      when(1, rows),
      when(0, { title: 'k' }),
    ];
    expect(
      run(
        pieces,
        { g: 0 },
        { 1: { '/p': [9], '/g': 1 }, 2: { '/g': 0 } },
        [1, 2],
      ),
    ).toEqual([undefined, [9]]);
  });

  it('belongs to the rows that leave with the turn', () => {
    const pieces = [when(1, rows), when(0, { title: 'k' })];
    expect(run(pieces, { g: 1 }, { 1: { '/p': [9], '/g': 0 } }, [1])).toEqual([
      [undefined],
    ]);
  });

  it('belongs to the names that leave with the turn, and the list shows the rest', () => {
    const pieces = [when(0, names), { properties: { p: rows } }];
    expect(
      run(pieces, { g: 0, p: [7] }, { 1: { '/p': { x: 9, y: 8 }, '/g': 1 } }, [
        1,
      ]),
    ).toEqual([{ y: 8 }]);
  });

  it('finds no original of a row whose list a default had replaced by an object', () => {
    const names66 = { properties: { x: { ...number, default: 66 } } };
    const pieces = [
      when(1, rows),
      { properties: { p: names66 } },
      when(0, { type: 'object' }),
    ];
    const writes = { 1: { '/g': 0 }, 2: { '/g': 1, '/p': [null, 9] } };
    expect(run(pieces, { g: 1, p: [7] }, writes, [1, 2])).toEqual([
      { x: 66 },
      [undefined, undefined],
    ]);
  });

  it('goes behind the original of a name also where the list itself showed and gets no row', () => {
    const pieces = [
      { properties: { p: rows } },
      when(1, names),
      when(0, number),
    ];
    const writes = { 1: { '/g': 0 }, 2: { '/g': 1, '/p': [] } };
    expect(run(pieces, { g: 1, p: { x: 5 } }, writes, [1, 2])).toEqual([
      undefined,
      { x: 5 },
    ]);
  });

  // The condition stands on the field, so nothing of it shows as the handler writes.
  it('joins the object that a field without a type kept, and what a name had stays with the name', () => {
    const on = (g: number, p: object) => ({
      properties: { p: { ...p, controls: { active: `/g === ${g}` } } },
    });
    const writes = { 1: { '/g': 1, '/p': { x: 9, z: 9 } } };
    expect(run([on(1, rows)], { g: 0, p: { y: 5 } }, writes, [1])).toEqual([
      { y: 5, x: 9, z: 9 },
    ]);
    expect(
      run([when(0, names), on(1, rows)], { g: 0, p: { y: 5 } }, writes, [1]),
    ).toEqual([{ y: 5, z: 9 }]);
  });
});

describe('what a handler gives to a field that its own condition hides', () => {
  const on = (g: string, p: object) => ({
    properties: { p: { ...p, controls: { active: g } } },
  });

  it.each<[string, object]>([
    ['the object', { '/p': { x: 7 } }],
    ['the name', { '/p/x': 7 }],
  ])('stays with the name while a list type shows, by %s', (_, given) => {
    const pieces = [on('/g !== 0', names), when(2, { type: 'array' })];
    const writes = { 1: { '/g': 2, ...given }, 2: { '/g': 1 } };
    expect(run(pieces, { g: 0 }, writes, [1, 2])).toEqual([
      undefined,
      { x: 7 },
    ]);
  });
});

describe('a child whose place the value closed as its declaration began to apply', () => {
  const chain = (pieces: object[], initial: object, given: unknown) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          g: {
            ...number,
            controls: {
              inject: (g: number) => (g === 1 ? { '/p': given } : undefined),
            },
          },
        },
        allOf: pieces,
      } as AuthoredSchema,
      defaultValue: { g: 0, ...initial },
    }) as FieldNode;
    root.find('/g')!.setValue(1 as never);
    return (root.outputValue as { p?: unknown }).p;
  };
  const offered = { properties: { x: { ...number, default: 66 } } };

  it.each<[string, unknown, unknown]>([
    ['the name', { x: 9 }, { x: 9 }],
    ['another name', { y: 9 }, { y: 9 }],
  ])(
    'takes no default where a handler gives %s in the next wave',
    (_, given, expected) => {
      const pieces = [
        when(1, offered),
        when(0, number),
        { properties: { p: rows } },
      ];
      expect(chain(pieces, { p: [7] }, given)).toEqual(expected);
    },
  );

  it('takes the default where nothing closed its place', () => {
    const pieces = [
      when(1, offered),
      when(0, number),
      { properties: { p: rows } },
    ];
    expect(chain(pieces, {}, { y: 9 })).toEqual({ x: 66, y: 9 });
  });

  it('is a row as well, as many as the list had that stood there without a field', () => {
    const pieces = [
      when(1, names),
      when(1, { items: { ...number, default: 55 } }),
    ];
    expect(chain(pieces, { p: [7, 8] }, [null, 9, null])).toEqual([
      undefined,
      9,
      55,
    ]);
  });
});
