import { expect, it } from 'vitest';

import { step } from './step';
import type { Operation, Result, Schema } from './types';

it('a failed first Solve preserves the successful comparison baseline', () => {
  const schema: Schema = {
    properties: {
      go: { type: 'boolean' },
      p: { type: ['string', 'number'] },
      copy: { controls: { derived: '../p' } },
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
    properties: { rate: { type: 'number' }, one, two, box },
  };
  const schemaB: Schema = {
    properties: { rate: { type: 'number' }, two, one, box },
  };
  const ops: Operation[] = [
    { kind: 'load', value: { rate: 1, one: 0, two: 0, box: { a: 0, c: 10 } } },
    { path: '/box/c', value: 999 },
    {
      kind: 'batch',
      writes: [
        { path: '/one', value: 1 },
        { path: '/two', value: 1 },
      ],
    },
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
    kind: 'batch',
    writes: [
      { path: '/one', value: 1 },
      { path: '/two', value: 1 },
    ],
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

it('departing parents scrub previously hidden descendants', () => {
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
    expect(closed.readings.get('/box/secret')?.keptSource).toBeUndefined();
    expect(reopened.readings.get('/box/secret')?.output).toBeUndefined();
    expect(reopened.readings.get('/box/shown')?.output).toBe(shown);
  }
});

it('a latent default dependency orders every sibling permutation', () => {
  const baseProps = {
    c: { type: 'string', default: 'C0' },
    a: { type: 'string' },
    b: { type: 'string', default: 'ON' },
  };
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
    const result = step({ properties, allOf }, undefined, {
      kind: 'load',
      value: {},
    });
    expect(result.readings.get('')?.output).toEqual({
      a: 'A1',
      b: 'ON',
      c: 'C1',
    });
  }
});
