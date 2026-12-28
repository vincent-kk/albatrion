import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';


const number = { type: 'number' };
const open = (schema: object, defaultValue: object) =>
  nodeFromJSONSchema({
        jsonSchema: { type: 'object', ...schema } as any,
        defaultValue,
      }) as unknown as FieldNode;
/** Turn a piece of the form on and off, and list what each turn called. */
function toggle(root: FieldNode, calls: unknown[]) {
  return [1, 0, 1, 0].map((on) => {
    calls.length = 0;
    root.find('/on')!.setValue(on);
    return [...calls];
  });
}

it.each([
  ['the handler it replaces', true, ['field', 3]],
  ['no handler', false, undefined],
])('runs the handler of a piece each time it applies over %s', (_, has, own) => {
  const calls: unknown[] = [];
  const run = (name: string) => ({
    controls: { inject: (value: unknown) => void calls.push([name, value]) },
  });
  const root = open(
    {
      properties: { on: number, x: { ...number, ...(has && run('field')) } },
      allOf: [
        { controls: { active: '/on === 1' }, properties: { x: run('piece') } },
      ],
    },
    { on: 0, x: 3 },
  );
  const back = own ? [own] : [];
  expect(toggle(root, calls)).toEqual([[['piece', 3]], back, [['piece', 3]], back]);
});

/** A list that leaves its empty end out while `/on` is 1. The handler of `go` writes once, the one of `k` ends that. */
const trimmed = (list: object, write?: Readonly<Record<string, unknown>>) => ({
  properties: {
    on: number,
    go: {
      ...number,
      controls: { inject: (value: unknown) => (value === 1 ? write : undefined) },
    },
    k: {
      ...number,
      controls: { inject: (value: unknown) => (value === 1 ? { '/on': 0 } : {}) },
    },
    l: { type: 'array', items: { type: 'string' }, ...list },
  },
  allOf: [
    {
      controls: { active: '/on === 1' },
      properties: { l: { options: { omitTrailingEmpty: true } } },
    },
  ],
});
/** Rows whose handler lists its position and what it was given. */
const watchedRows = (calls: unknown[]) => ({
  items: {
    type: 'string',
    controls: {
      inject: (value: unknown, { dataPath }: any) =>
        void calls.push([dataPath, value]),
    },
  },
});

it('runs the handler of a row each time a piece cuts it off or shows it again', () => {
  const calls: unknown[] = [];
  const root = open(trimmed(watchedRows(calls)), { on: 0, l: ['v', ''] });
  const cut = [['/l/1', undefined]];
  const shown = [['/l/1', '']];
  expect(toggle(root, calls)).toEqual([cut, shown, cut, shown]);
});

it.each([
  [
    'shows it again while the last row gets a value',
    { on: 1, l: ['a', '', ''] },
    { '/l/2': 'x', '/on': 0 },
    [['/l/1', ''], ['/l/2', 'x']],
  ],
  [
    'cuts it off while the last row loses its value',
    { on: 0, l: ['a', '', 'x'] },
    { '/l/2': '', '/on': 1 },
    [['/l/1', undefined], ['/l/2', undefined]],
  ],
  [
    'cuts off one row more while the list gets shorter',
    { on: 0, l: ['a', '', 'x'] },
    { '/l': ['a', ''], '/on': 1 },
    [['/l/1', undefined]],
  ],
  [
    'cuts it off and the next one shows it again',
    { on: 1, l: ['a', 'b'] },
    { '/l/1': '', '/k': 1 },
    [['/l/1', undefined], ['/l/1', '']],
  ],
])('runs the handler of a row whose value stays when the wave %s', (_, initial, write, expected) => {
  const calls: unknown[] = [];
  const root = open(trimmed(watchedRows(calls), write), initial);
  calls.length = 0;
  root.find('/go')!.setValue(1);
  expect(calls).toEqual(expected);
});

it('knows the end of a list whose output a reader edited', () => {
  const calls: unknown[] = [];
  const root = open(trimmed(watchedRows(calls)), { on: 1, l: ['v', ''] });
  const list = root.find('/l')!;
  for (const value of [list.value, list.outputValue])
    (value as unknown[])[1] = 'edited';
  calls.length = 0;
  root.find('/on')!.setValue(0);
  expect(calls).toEqual([['/l/1', expect.any(String)]]);
});

it('knows the end a list had after an input that was undone', () => {
  const calls: unknown[] = [];
  const { properties, allOf } = trimmed(watchedRows(calls));
  const loop = {
    ...number,
    default: 1,
    controls: { active: '/go === 9 && /loop === undefined' },
  };
  const root = open(
    { properties: { ...properties, loop }, allOf },
    { on: 1, l: ['v', ''] },
  );
  expect(() => root.setValue({ on: 1, go: 9, l: ['v', '', ''] })).toThrow();
  calls.length = 0;
  root.find('/on')!.setValue(0);
  expect(calls).toEqual([['/l/1', '']]);
});

it('runs the handler of a list when a piece cuts its end off', () => {
  const calls: unknown[] = [];
  const inject = (value: unknown) => void calls.push(value);
  const root = open(trimmed({ controls: { inject } }), { on: 0, l: ['v', ''] });
  expect(toggle(root, calls)).toEqual([[['v']], [['v', '']], [['v']], [['v', '']]]);
});

it('runs the handler of a field when a piece leaves its empty value out', () => {
  const calls: unknown[] = [];
  const inject = (value: unknown) => void calls.push(value);
  const root = open(
    {
      properties: { on: number, x: { type: 'string', controls: { inject } } },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { x: { options: { omitEmpty: false } } },
        },
      ],
    },
    { on: 1, x: '' },
  );
  expect(calls).toEqual(['']);
  expect(toggle(root, calls)).toEqual([[], [undefined], [''], [undefined]]);
});

/** A piece that applies while the condition holds. */
const piece = (active: string, l: object) => ({
  controls: { active },
  properties: { l },
});

it.each([
  ['a string', { type: 'string' }, 'v', ''],
  ['an object', { type: 'object', properties: { h: number } }, { h: 1 }, {}],
  ['a list', { type: 'array', items: number }, [1], []],
])('runs the handler of %s that a piece cuts off, whichever type of the row is written first', (_, type, full, empty) => {
  const inject = (value: unknown) => ({ '/n': value === undefined ? 1 : 2 });
  const row = { ...type, controls: { inject } };
  const types = [
    piece('/k !== 1', { items: number }),
    piece('/k === 1', { items: row }),
  ];
  const trims = piece('/on === 1', { options: { omitTrailingEmpty: true } });
  for (const pieces of [types, [...types].reverse()]) {
    const root = open(
      {
        properties: { on: number, k: number, n: number, l: { type: 'array' } },
        allOf: [...pieces, trims],
      },
      { on: 0, k: 1, l: [full, empty] },
    );
    root.find('/n')!.setValue(0);
    root.find('/on')!.setValue(1);
    expect(root.find('/n')!.value).toBe(1);
  }
});

it('tells a handler the place of the declaration that holds it, as its schema does', () => {
  const calls: unknown[] = [];
  const declare = (title: string) => ({
    ...number,
    title,
    controls: {
      inject: (_: unknown, { schemaPath, jsonSchema }: any) =>
        void calls.push([schemaPath, jsonSchema.title]),
    },
  });
  const root = open(
    {
      properties: { on: number, y: declare('field') },
      allOf: [
        {
          controls: { active: '/on === 1' },
          properties: { x: declare('first') },
        },
        {
          controls: { active: '/on === 2' },
          properties: { x: declare('second'), y: declare('piece') },
        },
      ],
    },
    { on: 1 },
  );
  expect(calls).toEqual([
    ['#/properties/y', 'field'],
    ['#/allOf/0/properties/x', 'first'],
  ]);
  calls.length = 0;
  root.find('/on')!.setValue(2);
  expect(calls).toEqual([
    ['#/allOf/1/properties/x', 'second'],
    ['#/allOf/1/properties/y', 'piece'],
  ]);
});
