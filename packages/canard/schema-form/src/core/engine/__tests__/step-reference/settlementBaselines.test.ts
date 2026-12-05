import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../types/jsonSchema';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';
import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';
import type { HandlerContext, Operation, Result, Schema } from './types';

it('retains child memory and hidden sources across a provisional close and reopen', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      start: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value ? { '/close': true } : undefined,
        },
      },
      close: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value ? { '/close': false, '/unrelated': 9 } : undefined,
        },
      },
      unrelated: { type: 'number' },
      show: { type: 'boolean' },
      p: {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            default: 2,
            controls: {
              derived: '2',
              injectTo: () => undefined,
              resetInteraction: 'true',
            },
          },
          h: { type: 'number', controls: { active: '/show' } },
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
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { start: false, close: false, show: true, p: { h: 7 } },
  });
  const hidden = step(schema, loaded.state, { path: '/show', value: false });
  const edited = step(schema, hidden.state, { path: '/p/x', value: 11 });
  const host = edited.readings.get('/p');
  const x = edited.readings.get('/p/x')!;
  const roundTrip = step(schema, edited.state, { path: '/start', value: true });
  expect(roundTrip.error).toBeUndefined();
  expect(roundTrip.readings.get('/p')).toEqual(host);
  expect(roundTrip.readings.get('/p/x')).toEqual(x);
  expect(roundTrip.readings.get('/p/h')).toMatchObject({
    isLive: false,
    keptSource: 7,
  });
  expect(roundTrip.readings.get('/unrelated')?.value).toBe(9);
  expect(roundTrip.state.memory.keys.get(x.instance)).toEqual(
    edited.state.memory.keys.get(x.instance),
  );
  expect(roundTrip.state.memory.marks).toEqual(edited.state.memory.marks);
  expect(roundTrip.calls.filter(({ path }) => path === '/p/x')).toEqual([]);
  expect(roundTrip.interactionResets ?? []).not.toContain(x.instance);
});

it('discards a temporary entry and keeps an independent reaction write', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      go: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value ? { '/close': false } : undefined,
        },
      },
      close: { type: 'boolean' },
      other: { type: 'number' },
      p: {
        type: 'object',
        properties: {
          x: { type: 'number', controls: { derived: '100' } },
          y: {
            type: 'number',
            default: 3,
            controls: {
              injectTo: (value: unknown) => ({
                '/close': true,
                '/other': value,
                '../x': 99,
              }),
            },
          },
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
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { go: false, close: true, p: { x: '2' } },
  });
  const result = step(schema, loaded.state, { path: '/go', value: true });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    instance: loaded.readings.get('/p')?.instance,
    strategy: 'terminal',
    keptSource: { x: '2' },
  });
  expect(result.readings.has('/p/x')).toBe(false);
  expect(result.readings.has('/p/y')).toBe(false);
  expect(result.readings.get('/other')?.value).toBe(3);
  expect(
    result.calls
      .filter(({ path }) => path === '/p/y')
      .map(({ value }) => value),
  ).toEqual([3]);
  expect(result.state.loadSnapshot).toEqual(loaded.state.loadSnapshot);
});

it('uses the exact new terminal payload when the same operation opens it again', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      go: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value ? { '/close': false } : undefined,
        },
      },
      close: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown, context: HandlerContext) =>
            value &&
            context.rootValue &&
            typeof context.rootValue === 'object' &&
            'ready' in context.rootValue &&
            context.rootValue.ready === true
              ? { '/p': { x: '4' }, '/close': false }
              : undefined,
        },
      },
      ready: { type: 'boolean' },
      p: {
        type: 'object',
        properties: {
          x: { type: 'number', controls: { derived: '100' } },
          old: { type: 'number' },
          trigger: {
            type: 'boolean',
            default: true,
            controls: {
              injectTo: (value: unknown) =>
                value ? { '/close': true, '/ready': true } : undefined,
            },
          },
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
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { go: false, close: true, ready: false, p: { x: '2', old: 7 } },
  });
  const result = step(schema, loaded.state, { path: '/go', value: true });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    strategy: 'branch',
    output: { x: 4 },
  });
  expect(result.readings.get('/p/x')).toMatchObject({
    keptSource: '4',
    value: 4,
  });
  expect(result.readings.get('/p/old')?.value).toBeUndefined();
  expect(result.readings.get('/p/trigger')?.value).toBeUndefined();
});

it('commits the first opening without later defaults when reactions exhaust the budget', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      close: { type: 'boolean' },
      spin: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) =>
            value === undefined ? undefined : { '.': Number(value) + 1 },
        },
      },
      p: {
        type: 'object',
        properties: {
          x: { type: 'number', controls: { derived: '99' } },
          y: {
            type: 'number',
            default: 7,
            controls: {
              injectTo: (value: unknown) =>
                value === undefined ? undefined : { '/spin': value },
            },
          },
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
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { close: true, p: { x: '2' } },
  });
  const result = step(schema, loaded.state, { path: '/close', value: false });
  expect(result.error?.kind).toBe('inject');
  expect(result.readings.get('/p')).toMatchObject({
    strategy: 'branch',
    output: { x: 2 },
  });
  expect(result.readings.get('/p/x')).toMatchObject({
    keptSource: '2',
    value: 2,
  });
  expect(result.readings.get('/p/y')).toMatchObject({
    isLive: true,
    value: undefined,
  });
  expect(result.state.loadSnapshot).toEqual(loaded.state.loadSnapshot);
  expect(result.state.memory.marks).toEqual(loaded.state.memory.marks);
});

it('keeps opaque caller sources when a first Solve cannot stabilize an opening', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      force: { type: 'boolean' },
      loop: { type: 'boolean' },
      p: { type: 'object', properties: { x: { type: 'number' } } },
    },
    allOf: [
      {
        controls: { active: './force || (./loop && ./p/x === 2)' },
        properties: { p: { options: { terminal: true } } },
      },
    ],
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { force: true, loop: true, p: { x: '2' } },
  });
  const stable = step(schema, undefined, {
    kind: 'load',
    value: { force: true, loop: true, p: { x: 2 } },
  });
  for (const seed of [0, 1, 2, 3]) {
    const unchangedStrategy = step(
      schema,
      stable.state,
      { path: '/force', value: false },
      {},
      seed,
    );
    expect(unchangedStrategy.error).toBeUndefined();
    expect(unchangedStrategy.readings.get('/p')).toMatchObject({
      strategy: 'terminal',
      value: { x: 2 },
    });
    const failed = step(
      schema,
      loaded.state,
      { path: '/force', value: false },
      {},
      seed,
    );
    expect(failed.error?.kind).toBe('solve');
    expect(failed.state.committed).toEqual(loaded.state.committed);
    expect(failed.state.sources.children.get('p')).toEqual(
      loaded.state.sources.children.get('p'),
    );
    expect(failed.state.sources.children.get('force')?.raw).toBe(false);
    expect(failed.state.memory).toEqual(loaded.state.memory);
    const recovered = step(
      schema,
      failed.state,
      { path: '/loop', value: false },
      {},
      seed,
    );
    expect(recovered.error).toBeUndefined();
    expect(recovered.readings.get('/p')).toMatchObject({
      strategy: 'branch',
      output: { x: 2 },
    });
    expect(recovered.readings.get('/p/x')?.keptSource).toBe('2');
  }
});

it('a failed first Solve preserves the successful comparison baseline', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      go: { type: 'boolean' },
      p: { type: ['string', 'number'] },
      copy: { type: JSON_VALUE_TYPES, controls: { derived: '../p' } },
      rate: { type: 'number' },
      manual: {
        type: 'number',
        controls: {
          active: '../copy !== "never"',
          derived: '../rate * 10',
        },
      },
    },
    allOf: [
      {
        controls: { active: './go === true && ./copy === 42' },
        properties: { p: { type: 'string' } },
      },
      {
        controls: { active: './go !== true || ./copy !== 42' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const s0 = step(schema, undefined, {
    kind: 'load',
    value: { go: false, p: '42', rate: 1 },
  });
  const s1 = step(schema, s0.state, { path: '/manual', value: 999 });
  const sErr = step(schema, s1.state, { path: '/go', value: true });
  const sRevert = step(schema, sErr.state, { path: '/go', value: false });
  expect(sErr.error?.kind).toBe('solve');
  expect(sErr.readings.get('/manual')?.isLive).toBe(false);
  expect(sErr.readings.get('/go')?.keptSource).toBe(true);
  expect(sErr.state.committed).toEqual(s1.state.committed);
  expect(sRevert.readings.get('/manual')?.output).toBe(999);
  const rewritten = step(schema, sErr.state, { path: '/p', value: 42 });
  expect(rewritten.error?.kind).toBe('solve');
  expect(rewritten.readings.get('/p')?.keptSource).toBe(42);
});

it('drops an equal whole write before invalidating its derived descendants', () => {
  const one: Schema = {
    type: 'number',
    controls: {
      injectTo: (v: unknown) =>
        v ? { '../box': { a: 2, c: 999 } } : undefined,
    },
  };
  const two: Schema = {
    type: 'number',
    controls: {
      injectTo: (v: unknown) => (v ? { '../box/a': 2 } : undefined),
    },
  };
  const box: Schema = {
    properties: {
      a: { type: 'number' },
      c: { type: 'number', controls: { derived: '../../rate * 10' } },
    },
  };
  const schemaA: Schema = {
    type: 'object',
    properties: { rate: { type: 'number' }, one, two, box },
  };
  const schemaB: Schema = {
    type: 'object',
    properties: { rate: { type: 'number' }, two, one, box },
  };
  const ops: Operation[] = [
    { kind: 'load', value: { rate: 1, one: 0, two: 0, box: { a: 0, c: 10 } } },
    { path: '/box/c', value: 999 },
    { path: '', value: { one: 1, two: 1 }, merge: true },
  ];
  for (const { schema, derived } of [
    { schema: schemaA, derived: 10 },
    { schema: schemaB, derived: 999 },
  ]) {
    let result: Result | undefined;
    for (const operation of ops)
      result = step(schema, result?.state, operation);
    expect(result?.readings.get('/box')?.output).toEqual({ a: 2, c: derived });
  }
});

it('later whole writes compare against newly written gated items', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      one: {
        type: 'number',
        controls: {
          injectTo: (v: unknown) =>
            v ? { '../arr': [{ x: 10, y: 1 }] } : undefined,
        },
      },
      two: {
        type: 'number',
        controls: {
          injectTo: (v: unknown) => (v ? { '../arr': [{ y: 1 }] } : undefined),
        },
      },
      arr: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            x: { type: 'number', controls: { active: '1 === 1' } },
            y: { type: 'number' },
          },
        },
      },
    },
  };
  const s0 = step(schema, undefined, {
    kind: 'load',
    value: { one: 0, two: 0, arr: [] },
  });
  const sInject = step(schema, s0.state, {
    path: '',
    value: { one: 1, two: 1 },
    merge: true,
  });
  const sBatch = step(schema, s0.state, {
    kind: 'batch',
    writes: [
      { path: '/arr', value: [{ x: 10, y: 1 }] },
      { path: '/arr', value: [{ y: 1 }] },
    ],
  });
  expect(sInject.readings.get('/arr')?.output).toEqual([{ y: 1 }]);
  expect(sBatch.readings.get('/arr')?.output).toEqual([{ y: 1 }]);
});

it('preserves sources of previously hidden descendants when their parent leaves', () => {
  const structure = {
    properties: {
      open: { type: 'boolean' },
      unlock: { type: 'boolean' },
      box: {
        type: 'object',
        properties: {
          secret: {
            type: 'string',
            controls: { active: '../../unlock === true' },
          },
          shown: { type: 'string' },
        },
      },
    },
  };
  for (const { departure, shown } of [
    { departure: { unsetOnInactive: true }, shown: undefined },
    {
      departure: { inactiveValue: { shown: 'replacement' } },
      shown: 'replacement',
    },
  ]) {
    const schema = {
      type: 'object',
      properties: {
        ...structure.properties,
        box: {
          ...structure.properties.box,
          controls: { active: '../open === true', ...departure },
        },
      },
    };
    const initial = step(schema, undefined, {
      kind: 'load',
      value: {
        open: true,
        unlock: true,
        box: { secret: 'kept', shown: 'initial' },
      },
    });
    const hidden = step(schema, initial.state, {
      path: '/unlock',
      value: false,
    });
    const closed = step(schema, hidden.state, { path: '/open', value: false });
    const reopened = step(schema, closed.state, {
      kind: 'batch',
      writes: [
        { path: '/open', value: true },
        { path: '/unlock', value: true },
      ],
    });
    expect(closed.readings.get('/box/secret')?.keptSource).toBe('kept');
    expect(reopened.readings.get('/box/secret')?.output).toBe('kept');
    expect(reopened.readings.get('/box/shown')?.output).toBe(shown);
  }
});

it('a latent default dependency orders every sibling permutation', async () => {
  const baseProps = {
    c: { type: 'string', default: 'C0' },
    a: { type: 'string' },
    b: { type: 'string', default: 'ON' },
  } satisfies Record<string, AuthoredSchema>;
  const allOf = [
    {
      controls: { active: './b === "ON"' },
      properties: { a: { default: 'A1' } },
    },
    {
      controls: { active: './a === "A1"' },
      properties: { c: { default: 'C1' } },
    },
  ];
  const { a, b, c } = baseProps;
  for (const properties of [
    { a, b, c },
    { a, c, b },
    { b, a, c },
    { b, c, a },
    { c, a, b },
    { c, b, a },
  ]) {
    const result = step({ type: 'object', properties, allOf }, undefined, {
      kind: 'load',
      value: {},
    });
    expect(result.readings.get('')?.output).toEqual({
      a: 'A1',
      b: 'ON',
      c: 'C1',
    });
    const label = Object.keys(properties).join('');
    const replay = await getDefaultReplays(
      { schema: { type: 'object', properties, allOf }, value: {} },
      `latent bridge · ${label}`,
    );
    expect(
      replay.frames
        .filter(({ stage }) => stage === 'fill')
        .map(({ target }) => target),
    ).toMatchObject(
      ['b', 'a', 'c'].map((name) => ({ address: { path: [name] } })),
    );
    expect(
      replay.frames.filter(({ stage }) => stage === 'choice').at(-1)?.target,
    ).toBeUndefined();
  }
}, 30_000);
