import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

it('replaces a rejected initial number source only where a default fills', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        filled: { type: 'number', default: 7 },
        unfilled: { type: 'number' },
      },
    },
    { filled: 'bad', unfilled: 'bad' },
  );

  expect(result.readings.get('/filled')?.keptSource).toBe(7);
  expect(result.readings.get('/unfilled')).toMatchObject({
    value: undefined,
    keptSource: 'bad',
  });
  expect(result.readings.get('')?.output).toEqual({ filled: 7 });
  expect(result.state.loadSnapshot).toEqual({ filled: 'bad', unfilled: 'bad' });
});

it('keeps a rejected write to a live field without refilling it', () => {
  const result = play(
    { type: 'object', properties: { n: { type: 'number', default: 7 } } },
    { n: 5 },
    { path: '/n', value: 'bad' },
  );

  expect(result.readings.get('/n')).toMatchObject({
    value: undefined,
    keptSource: 'bad',
  });
  expect(result.readings.get('')?.output).toEqual({});
});

it('protects an accepted null and fills a rejected null', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        requiredKind: { type: 'string', default: 'd' },
        nullable: { type: ['string', 'null'], default: 'd' },
      },
    },
    { requiredKind: null, nullable: null },
  );

  expect(result.readings.get('/requiredKind')?.keptSource).toBe('d');
  expect(result.readings.get('/nullable')?.keptSource).toBeNull();
  expect(result.readings.get('')?.output).toEqual({
    requiredKind: 'd',
    nullable: null,
  });
});

it('opens a rejected object source and fills its child', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: { n: { type: 'number', default: 3 } },
        },
      },
    },
    { box: 'bad' },
  );

  expect(result.readings.get('/box')?.keptSource).toEqual({});
  expect(result.readings.get('/box/n')?.keptSource).toBe(3);
  expect(result.readings.get('')?.output).toEqual({ box: { n: 3 } });
});

it('opens an object kind with a rejected null source', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: { n: { type: 'number', default: 3 } },
        },
      },
    },
    { box: null },
  );

  expect(result.readings.get('/box')?.keptSource).toEqual({});
  expect(result.readings.get('/box/n')?.keptSource).toBe(3);
  expect(result.readings.get('')?.output).toEqual({ box: { n: 3 } });
});

it.each([false, true])(
  'fills a narrowed union on readmission, with batching %s',
  (batch) => {
    const schema: Schema = {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        narrow: { type: 'boolean' },
        p: {
          type: ['string', 'number'],
          default: 0,
          controls: { active: '../open === true' },
        },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { p: { type: 'number' } },
        },
      ],
    };
    const narrowed = play(
      schema,
      { open: true, narrow: false, p: 'abc' },
      { path: '/narrow', value: true },
    );
    expect(narrowed.readings.get('/p')).toMatchObject({
      isLive: true,
      value: undefined,
      keptSource: 'abc',
    });

    const close = { path: '/open', value: false };
    const open = { path: '/open', value: true };
    const reopened = batch
      ? step(schema, narrowed.state, { kind: 'batch', writes: [close, open] })
      : step(schema, step(schema, narrowed.state, close).state, open);
    expect(reopened.error).toBeUndefined();
    expect(reopened.readings.get('/p')).toMatchObject({
      isLive: true,
      value: 0,
      keptSource: 0,
    });
    const widened = step(schema, reopened.state, {
      path: '/narrow',
      value: false,
    });
    expect(widened.readings.get('/p')?.value).toBe(0);
  },
);

it('fills a newly selected default at reload while a live field stays empty', () => {
  const schema: Schema = {
    type: 'object',
    properties: { choose: { type: 'boolean' }, p: { type: 'number' } },
    allOf: [
      {
        controls: { active: './choose === true' },
        properties: { p: { type: 'number', default: 7 } },
      },
    ],
  };
  const live = play(
    schema,
    { choose: false, p: 'bad' },
    { path: '/choose', value: true },
  );
  expect(live.readings.get('/p')).toMatchObject({
    value: undefined,
    keptSource: 'bad',
  });
  const reloaded = step(schema, live.state, {
    kind: 'load',
    value: { choose: true, p: 'bad' },
  });
  expect(reloaded.readings.get('')?.output).toEqual({ choose: true, p: 7 });
  expect(reloaded.readings.get('/p')?.keptSource).toBe(7);
});

it('holds a rejected formula result and advances its dependency key', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      n: { type: 'number', controls: { derived: '"x"' } },
      other: { type: 'boolean' },
    },
  };
  const loaded = play(schema, {});
  expect(loaded.error).toBeUndefined();
  expect(loaded.readings.get('/n')).toMatchObject({
    value: undefined,
    keptSource: 'x',
  });
  expect([...loaded.state.memory.keys.values()]).toEqual([
    { declaration: expect.any(Number), inputs: [] },
  ]);
  const next = step(schema, loaded.state, { path: '/other', value: true });
  expect(next.error).toBeUndefined();
  expect(next.readings.get('')?.output).toEqual({ other: true });
  expect(next.state.memory.keys).toEqual(loaded.state.memory.keys);
});

it('lets a formula fill its rejected initial value', () => {
  const result = play(
    {
      type: 'object',
      properties: { n: { type: 'number', controls: { derived: '9' } } },
    },
    { n: 'bad' },
  );

  expect(result.readings.get('/n')?.keptSource).toBe(9);
  expect(result.readings.get('')?.output).toEqual({ n: 9 });
});

it('protects accepted entries and fills rejected ones in a compound injection', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          properties: {
            keep: { type: 'number' },
            fill: { type: 'number' },
            leave: { type: 'number' },
          },
        },
        trigger: {
          type: 'number',
          controls: {
            injectTo: () => ({ '/box': { keep: 8, fill: 9, extra: 10 } }),
          },
        },
      },
    },
    { box: { keep: '2', fill: 'bad', leave: 'also bad' } },
  );

  expect(result.readings.get('/box/keep')?.keptSource).toBe('2');
  expect(result.readings.get('/box/fill')?.keptSource).toBe(9);
  expect(result.readings.get('/box/leave')?.keptSource).toBe('also bad');
  expect(result.readings.get('')?.output).toEqual({
    box: { keep: 2, fill: 9 },
  });
});

it('protects array extent and fills rejected entries from a container default', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        list: { type: 'array', items: { type: 'number' }, default: [8, 9, 10] },
      },
    },
    { list: ['2', 'bad'] },
  );

  expect(result.readings.get('/list/0')?.keptSource).toBe('2');
  expect(result.readings.get('/list/1')?.keptSource).toBe(9);
  expect(result.readings.get('/list')?.output).toEqual([2, 9]);
});

it('uses the selected kinds for a formula load under compatible schedules', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      narrow: { type: 'boolean' },
      n: {
        type: ['string', 'number'],
        controls: { derived: '7' },
      },
    },
    allOf: [
      {
        controls: { active: './narrow === true' },
        properties: { n: { type: 'number' } },
      },
    ],
  };
  for (const seed of [0, 1, 2, 3]) {
    const result = step(
      schema,
      undefined,
      { kind: 'load', value: { narrow: true, n: 'bad' } },
      {},
      seed,
    );

    expect(result.error).toBeUndefined();
    expect(result.readings.get('/n')?.keptSource).toBe(7);
    expect(result.readings.get('')?.output).toEqual({ narrow: true, n: 7 });
  }
});

it('keeps a rejected source unread when written again', () => {
  const schema: Schema = {
    type: 'object',
    properties: { n: { type: 'number' } },
  };
  const loaded = play(schema, { n: 'bad' });
  const repeated = step(schema, loaded.state, { path: '/n', value: 'bad' });
  expect(repeated.readings.get('/n')).toMatchObject({
    output: undefined,
    keptSource: 'bad',
  });
});

it('recomputes a descendant when a whole write repeats the source with a different output', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      mode: { type: 'string' },
      obj: {
        type: 'object',
        properties: {
          a: { type: 'number', default: 1 },
          u: { type: ['string', 'number'] },
          d: { type: 'number', controls: { derived: '../a' } },
        },
        allOf: [
          {
            controls: { active: '../mode === "num"' },
            properties: { u: { type: 'number' } },
          },
        ],
      },
    },
  };
  const initial = { mode: 'num', obj: { a: 1, u: 'draft' } };
  const overridden = play(schema, initial, { path: '/obj/d', value: 9 });
  expect(overridden.readings.get('/obj')?.output).toEqual({ a: 1, d: 9 });
  const repeated = step(schema, overridden.state, {
    path: '/obj',
    value: { ...initial.obj, d: 9 },
  });

  expect(repeated.error).toBeUndefined();
  expect(repeated.readings.get('/obj/d')?.value).toBe(1);
  expect(repeated.readings.get('/obj/u')?.keptSource).toBe('draft');
});
