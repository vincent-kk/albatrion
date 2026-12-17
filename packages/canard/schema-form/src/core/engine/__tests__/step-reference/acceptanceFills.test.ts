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
it('protects only accepted terminal portions as children appear and react', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      rate: { type: 'number' },
      p: {
        type: 'object',
        properties: {
          converted: { type: 'number', controls: { derived: '../../rate' } },
          zero: { type: 'number', default: 1 },
          text: { type: 'string', default: 'replacement' },
          missing: { type: 'number', default: 8 },
          rejected: {
            type: 'number',
            default: 7,
            controls: { derived: '../../rate' },
          },
          untouched: { type: 'number' },
          trigger: {
            type: 'boolean',
            default: true,
            controls: {
              injectTo: (value: unknown) =>
                value
                  ? {
                      '../converted': 90,
                      '../zero': 91,
                      '../text': 'changed',
                      '../missing': 92,
                      '../rejected': 93,
                      '../filled': 94,
                    }
                  : undefined,
            },
          },
          filled: { type: 'number' },
        },
      },
    },
    allOf: [
      {
        controls: { active: '!./open' },
        properties: { p: { options: { terminal: true } } },
      },
    ],
  };
  const payload = {
    converted: '2',
    zero: 0,
    text: '',
    rejected: 'bad',
    untouched: 'bad',
    filled: 'bad',
  };
  const initial = step(schema, undefined, {
    kind: 'load',
    value: { open: false, rate: 99, p: payload },
  });
  const changed = step(schema, initial.state, { path: '/rate', value: 100 });
  const opened = step(schema, changed.state, { path: '/open', value: true });
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { open: true, rate: 100, p: payload },
  });
  expect(opened.readings.get('/p')?.value).toEqual(
    loaded.readings.get('/p')?.value,
  );
  expect(opened.readings.get('/p')?.output).toEqual({
    converted: 2,
    zero: 0,
    missing: 8,
    rejected: 7,
    trigger: true,
    filled: 94,
  });
  expect(opened.readings.get('/p/converted')).toMatchObject({
    keptSource: '2',
    value: 2,
  });
  expect(opened.readings.get('/p/text')).toMatchObject({
    keptSource: '',
    value: '',
  });
  expect(opened.readings.get('/p/untouched')).toMatchObject({
    keptSource: 'bad',
    value: undefined,
  });
  expect(opened.calls.filter(({ path }) => path === '/p/trigger')).toHaveLength(
    1,
  );
  expect(opened.state.loadSnapshot).toEqual(initial.state.loadSnapshot);
  const edited = step(schema, opened.state, {
    path: '/p/converted',
    value: 11,
  });
  const reset = step(schema, edited.state, {
    kind: 'reset',
    path: '/p/converted',
  });
  expect(reset.readings.get('/p/converted')).toMatchObject({
    keptSource: '2',
    value: 2,
  });
});

it('distinguishes a narrowing live child from a newly appearing child with the same rejected source', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      close: { type: 'boolean' },
      narrow: { type: 'boolean' },
      p: {
        type: 'object',
        properties: { x: { type: ['string', 'number'], default: 7 } },
      },
    },
    allOf: [
      {
        controls: { active: './close' },
        properties: { p: { options: { terminal: true } } },
      },
      {
        controls: { active: './narrow' },
        properties: { p: { properties: { x: { type: 'number' } } } },
      },
    ],
  };
  const initial = play(schema, {
    close: false,
    narrow: false,
    p: { x: 'bad' },
  });
  const instance = initial.readings.get('/p/x')?.instance;
  const narrowed = step(schema, initial.state, {
    path: '/narrow',
    value: true,
  });
  expect(narrowed.readings.get('/p/x')).toMatchObject({
    instance,
    keptSource: 'bad',
    value: undefined,
    isMisfit: true,
  });
  const widened = step(schema, narrowed.state, {
    path: '/narrow',
    value: false,
  });
  expect(widened.readings.get('/p/x')).toMatchObject({
    instance,
    value: 'bad',
  });
  const closed = step(schema, widened.state, { path: '/close', value: true });
  const opened = step(schema, closed.state, {
    path: '',
    value: { close: false, narrow: true },
    merge: true,
  });
  const child = opened.readings.get('/p/x')!;
  expect(child).toMatchObject({ keptSource: 7, value: 7 });
  expect(child.instance).not.toBe(instance);
  expect(child.isMisfit ?? false).toBe(false);
  expect(opened.state.memory.marks.has(child.instance)).toBe(true);
});

it('opens sibling scopes independently and leaves disabled fills unmaterialized', () => {
  const field = {
    type: 'object',
    properties: {
      x: { type: 'number', default: 7 },
      y: { type: 'number', default: 8 },
    },
  } as const;
  const schema: Schema = {
    type: 'object',
    properties: {
      left: field,
      right: field,
      a: { type: 'boolean' },
      b: { type: 'boolean' },
    },
    allOf: [
      {
        controls: { active: './a' },
        properties: { left: { options: { terminal: true } } },
      },
      {
        controls: { active: './b' },
        properties: { right: { options: { terminal: true } } },
      },
    ],
  };
  const initial = play(schema, {
    a: true,
    b: true,
    left: { x: '0' },
    right: { y: '2' },
  });
  for (const automatic of ['on', 'off'] as const) {
    const opened = step(schema, initial.state, {
      path: '',
      value: { a: false, b: false },
      merge: true,
      automatic,
    });
    expect(opened.readings.get('/left/x')?.keptSource).toBe('0');
    expect(opened.readings.get('/right/y')?.keptSource).toBe('2');
    expect(opened.readings.get('/left')?.value).toEqual(
      automatic === 'on' ? { x: 0, y: 8 } : { x: 0 },
    );
    expect(opened.readings.get('/right')?.value).toEqual(
      automatic === 'on' ? { x: 7, y: 2 } : { y: 2 },
    );
    expect(opened.state.loadSnapshot).toEqual(initial.state.loadSnapshot);
  }
});

it('protects zero on entry and distinguishes accepted null from a rejected null host', () => {
  for (const [value, nullable, expected] of [
    [{ k: 0 }, false, { k: 0, x: 8 }],
    [null, true, null],
    [null, false, { k: 1, x: 8 }],
  ] as const) {
    const schema: Schema = {
      type: 'object',
      properties: {
        close: { type: 'boolean' },
        p: {
          type: 'object',
          nullable,
          properties: {
            k: { type: 'number', default: 1 },
            x: { type: 'number', default: 8 },
          },
        },
      },
      allOf: [
        {
          controls: { active: './close' },
          properties: { p: { options: { terminal: true } } },
        },
      ],
    };
    const terminal = play(schema, { close: true, p: value });
    const opened = step(schema, terminal.state, {
      path: '/close',
      value: false,
    });
    expect(opened.readings.get('/p')?.value).toEqual(expected);
    expect(opened.readings.get('/p/k')?.isLive ?? false).toBe(
      expected !== null,
    );
    expect(opened.state.loadSnapshot).toEqual(terminal.state.loadSnapshot);
  }
});
