import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type ArrayNode,
  type FieldNode,
  SetValueOption,
} from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { active, list, number, object } from './fixtures/schemaPieces';

/** What a field remembers of its formula belongs to the formula and to the paths, not to the place they stand at. */

const text = { type: 'string' };
const formula = (derived: string, watch?: string[]) => ({
  ...number,
  controls: { derived, ...(watch && { watch }) },
});
const shared = (controls?: object) => ({
  $ref: '#/$defs/F',
  ...(controls && { controls }),
});
const rows = (first: object, rest: object) =>
  list(object({ f: rest }), { prefixItems: [object({ f: first })] });

interface Report {
  readonly code: string;
  readonly details?: {
    readonly errors?: readonly Report[];
    readonly path?: string;
  };
}
/** Name the fields whose expression an input reported. */
const listThrown = ({ code, details }: Report): string[] =>
  details?.errors?.flatMap(listThrown) ??
  (code === FormErrorCode.ExpressionThrew ? [String(details?.path)] : [code]);

/** Open a form whose inputs give back the fields of which an expression threw. */
function open(schema: object, initial: object) {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema as Parameters<
      typeof nodeFromJSONSchema
    >[0]['jsonSchema'],
    defaultValue: initial,
  }) as unknown as FieldNode;
  const attempt = (input: () => void): string[] => {
    try {
      input();
      return [];
    } catch (error) {
      return listThrown(error as Report);
    }
  };
  return {
    root,
    set: (path: string, value: unknown) =>
      attempt(() => root.find(path)!.setValue(value as never)),
    merge: (value: object) =>
      attempt(() => root.setValue(value as never, SetValueOption.Merge)),
    remove: (path: string, index: number) =>
      attempt(() => (root.find(path) as ArrayNode).remove(index)),
    read: (path: string) => root.find(path)!.value,
  };
}

describe('a watched path is the address it leads to', () => {
  const watching = (watch: string[]) =>
    object(
      { f: formula('/s + 1', watch) },
      {
        allOf: [
          {
            ...active('/w === 2'),
            properties: { f: { ...number, controls: { watch } } },
          },
        ],
      },
    );
  it.each([
    ['a relative path in a row two lists share', ['../../../w'], true],
    ['a relative path in a row of one list', ['../../../w'], false],
    ['an absolute path in a row two lists share', ['/w'], true],
  ])('hears %s after the list is stated again', (_, watch, isShared) => {
    const row = { $ref: '#/$defs/R' };
    const { set, read } = open(
      {
        properties: {
          s: number,
          w: number,
          a: list(row),
          ...(isShared && { b: list(row) }),
        },
        $defs: { R: watching(watch) },
      },
      { s: 3, w: 1, a: [{ f: 23 }] },
    );
    set('/w', 2);
    expect(read('/a/0/f')).toBe(4);
    set('/a/0/f', 23);
    set('/w', 3);
    expect(read('/a/0/f')).toBe(4);
  });

  it('is one path in two spellings', () => {
    const piece = (mode: number, watch: string[]) => ({
      ...active(`/mode === ${mode}`),
      properties: { o: { properties: { f: { controls: { watch } } } } },
    });
    const { set, merge, read } = open(
      {
        properties: {
          mode: number,
          s: number,
          a: number,
          o: object({ f: formula('/s + 1') }),
        },
        allOf: [piece(1, ['/a', '/nobody']), piece(2, ['/nobody', '../../a'])],
      },
      { mode: 1, s: 3, a: 1, nobody: 8, o: { f: 23 } },
    );
    set('/mode', 2);
    expect(read('/o/f')).toBe(23);
    merge({ mode: 1, a: 5 });
    expect(read('/o/f')).toBe(4);
    set('/o/f', 23);
    merge({ mode: 2, nobody: 9 });
    expect(read('/o/f')).toBe(4);
  });
});

/** The row at 1 moves to the first place, whose definition differs in nothing the formula reads. */
it.each<[title: string, F: object, first: object, rest: object]>([
  [
    'another list of paths',
    formula('/s + 1'),
    shared({ watch: ['/a'] }),
    shared({ watch: ['/b'] }),
  ],
  [
    'two spellings of one argument, bound once or twice',
    formula('/s + ../../../s'),
    shared(active('/s === 3').controls),
    shared(),
  ],
  [
    'a path that the formula reads as well',
    formula('/s + 1', ['/s']),
    shared(active('/s === 3').controls),
    shared(),
  ],
  [
    'no difference but the setting beside the reference',
    formula('/s + 1'),
    shared(active('/s === 3').controls),
    shared(),
  ],
  [
    'the same path',
    formula('/s + 1'),
    shared({ watch: ['/a'] }),
    shared({ watch: ['/a'] }),
  ],
])(
  'keeps the value the caller gave when the row moves to a place with %s',
  (_, F, first, rest) => {
    const { root, remove, read, set } = open(
      {
        properties: {
          s: number,
          a: number,
          b: number,
          rows: rows(first, rest),
        },
        $defs: { F },
      },
      { s: 3, a: 1, b: 2, rows: [{ f: 7 }, { f: 23 }] },
    );
    remove('/rows', 0);
    expect(root.outputValue).toEqual({ s: 3, a: 1, b: 2, rows: [{ f: 23 }] });
    set('/s', 3);
    expect(read('/rows/0/f')).toBe(23);
  },
);

/**
 * The first row has `v` 1 unless the last column says otherwise, and the second, whose `v` is 2, moves to its place. So
 * `/rows/0/v` goes from 1 to 2 and `../v` stays 2.
 */
it.each<
  [title: string, first: string[], rest: string[], f: number, v?: number]
>([
  [
    'keeps the value where the only path left says the same',
    ['../v'],
    ['../v', '/rows/0/v'],
    23,
  ],
  [
    'runs where the only path left says another value',
    ['/rows/0/v'],
    ['../v', '/rows/0/v'],
    4,
  ],
  ['runs in the other order too', ['/rows/0/v'], ['/rows/0/v', '../v'], 4],
  [
    'finds a path that is written alike first',
    ['../v', '/rows/0/v'],
    ['/rows/0/v', '../v'],
    4,
  ],
  [
    'runs where two paths lead to one address and said two things',
    ['../../0/v'],
    ['../v', '/rows/0/v'],
    4,
  ],
  [
    'keeps the value where they said one thing',
    ['../../0/v'],
    ['../v', '/rows/0/v'],
    23,
    2,
  ],
  ['hears a new path from its present value', ['/s'], ['../v'], 23],
])('a list stated for each place %s', (_, first, rest, f, v = 1) => {
  const place = (watch: string[]) =>
    object({ v: number, f: shared({ watch }) });
  const { root, remove } = open(
    {
      properties: {
        s: number,
        rows: list(place(rest), { prefixItems: [place(first)] }),
      },
      $defs: { F: formula('/s + 1') },
    },
    {
      s: 3,
      rows: [
        { v, f: 15 },
        { v: 2, f: 23 },
      ],
    },
  );
  remove('/rows', 0);
  expect(root.outputValue).toEqual({ s: 3, rows: [{ v: 2, f }] });
});

describe('a formula that threw', () => {
  const F = { ...text, controls: { derived: '(/s).trim()' } };
  const nullable = { type: ['string', 'null'] };

  it.each([
    ['another definition', { ...shared(), title: 'First' }],
    ['the same definition', shared()],
  ])('runs again after its row moved to %s', (_, first) => {
    const { set, remove, read } = open(
      {
        properties: { s: nullable, rows: rows(first, shared()) },
        $defs: { F },
      },
      { s: 'a', rows: [{ f: 'one' }, { f: 'two' }] },
    );
    expect(set('/s', null)).toEqual(['/rows/0/f', '/rows/1/f']);
    expect(remove('/rows', 0)).toEqual(['/rows/0/f']);
    // The field keeps the value it has while the formula throws.
    expect(read('/rows/0/f')).toBe('two');
  });

  it('gives no other formula a reason to run', () => {
    const { merge, set, read } = open(
      {
        properties: {
          mode: number,
          go: {
            ...number,
            controls: {
              inject: (value: unknown) =>
                value === 1 ? { '/mode': 0 } : undefined,
            },
          },
          s: nullable,
          t: text,
          f: text,
        },
        allOf: [
          { ...active('/mode === 1'), properties: { f: F } },
          {
            ...active('/mode === 2'),
            properties: {
              f: { ...text, controls: { derived: '(/t).trim()' } },
            },
          },
        ],
      },
      { mode: 1, go: 0, s: 'a', t: 'next', f: 'mine' },
    );
    merge({ s: null, go: 1 });
    expect(read('/f')).toBe('mine');
    set('/mode', 2);
    expect(read('/f')).toBe('mine');
  });

  it('runs again after its field turned to another type in the input it threw in', () => {
    const turn = (value: unknown) => (value === 1 ? { '/m': 2 } : undefined);
    const { merge, set, read } = open(
      {
        properties: {
          m: number,
          u: number,
          s: nullable,
          go: { ...number, controls: { inject: turn } },
        },
        allOf: [
          {
            properties: {
              f: { type: ['string', 'number'], controls: F.controls },
            },
          },
          { ...active('/m === 2'), properties: { f: text } },
        ],
      },
      { m: 1, go: 0, s: 'a', f: 'mine' },
    );
    expect(merge({ s: null, go: 1 })).toEqual(['/f']);
    expect(set('/u', 1)).toEqual(['/f']);
    expect(set('/u', 2)).toEqual(['/f']);
    expect(set('/s', 'b')).toEqual([]);
    expect(read('/f')).toBe('b');
  });

  it('is new to a field that left in the input it threw in and returns with its value', () => {
    const leave = (value: unknown) => (value === 1 ? { '/m': 0 } : undefined);
    const { merge, set, read } = open(
      {
        properties: {
          m: number,
          s: nullable,
          go: { ...number, controls: { inject: leave } },
          f: { ...F, controls: { ...F.controls, active: '/m === 1' } },
        },
      },
      { m: 1, go: 0, s: 'a', f: 'mine' },
    );
    expect(merge({ s: null, go: 1 })).toEqual(['/f']);
    expect(set('/m', 1)).toEqual([]);
    expect(read('/f')).toBe('mine');
  });

  it('is new to a form that is reset to its first value', () => {
    const { root, set, read } = open(
      { properties: { s: nullable, f: F } },
      { s: null, f: 'mine' },
    );
    set('/s', 'x');
    expect(set('/s', null)).toEqual(['/f']);
    root.resetSubtree();
    expect(read('/f')).toBe('mine');
  });

  it('is new to the row that takes the place of the one it threw in', () => {
    const row = object({
      s: nullable,
      f: { ...text, controls: { derived: '(../s).trim()' } },
    });
    const { set, read } = open(
      { properties: { rows: list(row) } },
      { rows: [{ s: 'ok' }] },
    );
    expect(set('/rows/0/s', null)).toEqual(['/rows/0/f']);
    expect(set('/rows', [{ s: null, f: 'mine' }])).toEqual([]);
    expect(read('/rows/0/f')).toBe('mine');
  });
});
