import { expect, it } from 'vitest';

import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

/** An input is drawn again when its own address, or one above it, is among those a handler wrote. */
it.each([
  ['a key of an object', { '/o/t/u': 5 }, ['/o/t/u']],
  ['a row no declaration makes a field', { '/l/0/u': 5 }, ['/l/0/u']],
  ['a part of the value of a number', { '/a/t': 5 }, ['/a']],
  ['a key that has the value already', { '/o/k': 1 }, []],
  ['a row that has the value already', { '/l/0': 1 }, []],
  ['a position no list has', { '/l/3': 5 }, []],
  ['a name without a value in a key', { '/o/m': { u: undefined } }, []],
  ['a value and then the one that stood there', { '/a': 5, './../a': 1 }, []],
  ['one key twice', { '/o/k': 5, './../o/k': 6 }, ['/o/k']],
  ['a list and then a row of it', { '/l': [2, 3], '/l/1': 5 }, ['/l', '/l/1']],
  ['one name inside a key twice', { '/o/t/u': 5, './../o/t/u': 6 }, ['/o/t/u']],
  ['a row and then the list', { '/l/0': 5, '/l': [2, 3] }, ['/l']],
  [
    'a key and then the object around it, which keeps its value',
    { '/o/k': 5, '/o': { p: 1, k: 1, m: {} } },
    [],
  ],
  ['no value to a field of a missing object', { '/n/p': undefined }, ['/n/p']],
  ['no value to a key of a missing object', { '/n/t': undefined }, ['/n/t']],
  ['no value to a field of an object', { '/o/q': undefined }, []],
  [
    'two keys of an object, one with its own value',
    { '/o/k': 1, '/o/t': 2 },
    ['/o/t'],
  ],
])('a handler that writes %s names what it changed', (_, writes, touched) => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        go: {
          ...NUMBER,
          controls: {
            inject: (value: unknown) => (value === 1 ? writes : undefined),
          },
        },
        a: NUMBER,
        o: { type: 'object', properties: { p: NUMBER, q: NUMBER } },
        n: { type: 'object', properties: { p: NUMBER } },
        l: { type: 'array' },
      },
    } as Parameters<typeof compileForm>[0]),
    { a: 1, o: { p: 1, k: 1, m: {} }, l: [1] },
  );
  const { touches } = run(form, {
    kind: 'write',
    target: { segments: ['go'] },
    mode: 'replace',
    origin: 'call',
    value: 1,
  }) as SettledOutcome;
  expect(
    touches
      .filter(({ writer }) => writer !== 'caller')
      .map(({ segments }) => '/' + segments.join('/')),
  ).toEqual(touched);
});

it('names a key and a row that only a piece without effect gives a field', () => {
  const inject = (value: unknown) =>
    value === 1 ? { '/o/x': 5, '/l/0': 5 } : undefined;
  const form = mount(
      compileForm({
        type: 'object',
        properties: {
          go: { ...NUMBER, controls: { inject } },
          o: { type: 'object' },
          l: { type: 'array' },
        },
        allOf: [
          {
            controls: { active: '/go === 2' },
            properties: {
              o: { properties: { x: NUMBER } },
              l: { items: NUMBER },
            },
          },
        ],
      } as Parameters<typeof compileForm>[0]),
      { o: { k: 1 }, l: [1] },
    );
  const { touches } = run(form, {
    kind: 'write',
    target: { segments: ['go'] },
    mode: 'replace',
    origin: 'call',
    value: 1,
  }) as SettledOutcome;
  expect(
    touches
      .filter(({ writer }) => writer !== 'caller')
      .map(({ segments }) => '/' + segments.join('/')),
  ).toEqual(['/o/x', '/l/0']);
});

it('names a field whose formula ran in the same wave, but nothing below a null that came with the input', () => {
  const inject = (value: unknown) =>
    value === 1
      ? { '/d': 9, '/rows/0': { t: 1 }, '/rows/0/in/a': 5 }
      : undefined;
  const part = { type: ['object', 'null'], properties: { a: NUMBER } };
  const row = { type: 'object', properties: { in: part } };
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        go: { ...NUMBER, controls: { inject } },
        d: { ...NUMBER, controls: { derived: '/go * 2' } },
        rows: { type: 'array', items: row },
      },
    } as Parameters<typeof compileForm>[0]),
    { rows: [] },
  );
  const { touches } = run(form, {
    kind: 'write',
    target: { segments: [] },
    mode: 'merge',
    origin: 'call',
    value: { go: 1, rows: [{ in: null }] },
  }) as SettledOutcome;
  expect(form.readings.get(0)?.output).toEqual({
    go: 1,
    d: 9,
    rows: [{ in: null, t: 1 }],
  });
  expect(
    touches
      .filter(({ writer }) => writer !== 'caller')
      .map(({ segments }) => '/' + segments.join('/')),
  ).toEqual(['/d', '/rows/0']);
});

/** The load protects the length of the list, so a row past it never exists, though the entry found it. */
it.each([
  ['with items', { items: { type: 'object', properties: { x: NUMBER } } }],
  ['without items', {}],
])(
  'names no write to a row that a protected list %s never gets',
  (_, items) => {
    const at1 = (write: object) => ({
      ...NUMBER,
      controls: {
        inject: (value: unknown) => (value === 1 ? write : undefined),
      },
    });
    const compiled = compileForm({
      type: 'object',
      properties: {
        g: at1({ '/r': [{ x: 2 }, {}] }),
        h: at1({ '/r/1': { u: 7 } }),
        r: { type: 'array', ...items },
      },
    } as Parameters<typeof compileForm>[0]);
    const form = createEngineState(compiled);
    const { touches } = run(form, {
      kind: 'load',
      scope: 'mount',
      value: { g: 1, h: 1, r: [{}] },
    }) as SettledOutcome;
    expect(form.readings.get(0)?.output).toEqual({ g: 1, h: 1, r: [{ x: 2 }] });
    expect(
      touches
        .filter(({ writer }) => writer !== 'caller')
        .map(({ segments }) => '/' + segments.join('/')),
    ).toEqual(['/r']);
  },
);

/** A step is a position where a list shows and a name anywhere else, whichever type is written first. */
it.each([
  ['a list shows', 1, [{ a: 3 }], ['r', 0, 'a']],
  ['an object with the key 0 shows', 2, { 0: { a: 3 } }, ['r', '0', 'a']],
  ['no type shows', 3, { 0: { a: 3 } }, ['r', '0', 'a']],
])('tells the address a handler wrote by what stands there: %s', (_, k, r, segments) => {
  const inject = (value: unknown) => (value === 1 ? { '/r/0/a': 7 } : undefined);
  const row = { type: 'object', properties: { a: NUMBER } };
  const pieces = [NUMBER, { type: 'array', items: row }, { type: 'object', properties: { 0: row } }].map(
    (schema, index) => ({ controls: { active: './k === ' + index }, properties: { r: schema } }),
  );
  const orders = [[0, 1, 2], [1, 2, 0], [2, 1, 0]];
  for (const allOf of orders.map((order) => order.map((index) => pieces[index]))) {
    const properties = { k: NUMBER, go: { ...NUMBER, controls: { inject } } };
    const form = mount(
      compileForm({ type: 'object', properties, allOf } as Parameters<typeof compileForm>[0]),
      { k, go: 0, r },
    );
    const { touches } = run(form, {
      kind: 'write',
      target: { segments: ['go'] },
      mode: 'replace',
      origin: 'call',
      value: 1,
    }) as SettledOutcome;
    expect(touches.filter(({ writer }) => writer !== 'caller').map((touch) => touch.segments)).toEqual([segments]);
  }
});
