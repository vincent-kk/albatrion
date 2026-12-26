import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { observeEdge } from './observeEdge';
import { play } from './play';
import { step } from './step';

it('observes the net changed paths and root delivery of a batch', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: JSON_VALUE_TYPES },
      b: { type: JSON_VALUE_TYPES },
    },
  };
  const before = play(schema, { a: 0, b: 0 });
  const after = step(schema, before.state, {
    kind: 'batch',
    writes: [
      { path: '/a', value: 1 },
      { path: '/b', value: 2 },
      { path: '/a', value: 0 },
    ],
  });
  expect(observeEdge(before.state, after)).toEqual({
    values: ['', '/b'],
    liveness: [],
    types: [],
    interactionResets: [],
    onChangeCount: 1,
  });
  expect(observeEdge(after.state, after).onChangeCount).toBe(0);
});

it('delivers the diagnostic sweep as the published end of a batch', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      copy: { type: ['string', 'number'], controls: { derived: '../p' } },
    },
    allOf: [
      {
        controls: { active: './copy === "42"' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const before = play(schema, { p: 'hi' });
  const after = step(schema, before.state, {
    kind: 'batch',
    writes: [{ path: '/p', value: '42' }],
  });
  expect(before.readings.get('')?.output).toEqual({ p: 'hi', copy: 'hi' });
  expect(after.error?.kind).toBe('solve');
  expect(after.state.committed).toEqual(before.readings);
  expect(after.state.failedReadings).toEqual(after.readings);
  expect(after.readings.get('')?.output).toEqual({ p: '42', copy: 42 });
  for (const path of ['/p', '/copy']) {
    expect(before.readings.get(path)).toMatchObject({
      value: 'hi',
      isLive: true,
      types: ['string', 'number'],
    });
    expect(after.readings.get(path)).toMatchObject({
      value: path === '/p' ? '42' : 42,
      isLive: true,
      types: ['string', 'number'],
    });
  }
  expect(observeEdge(before.state, after)).toEqual({
    values: ['', '/p', '/copy'],
    liveness: [],
    types: [],
    interactionResets: [],
    onChangeCount: 1,
  });
});

it('observes liveness and type changes without a root output change', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        properties: { n: { type: ['string', 'number'] } },
        allOf: [
          {
            controls: { active: '@.open === true' },
            properties: {
              n: { type: 'number' },
              extra: { type: JSON_VALUE_TYPES },
            },
          },
        ],
      },
    },
  };
  const before = play(schema, {});
  const after = step(schema, before.state, {
    kind: 'context',
    value: { open: true },
  });
  expect(observeEdge(before.state, after)).toEqual({
    values: [],
    liveness: ['/box/extra'],
    types: ['/box/n'],
    interactionResets: [],
    onChangeCount: 0,
  });
});

it('observes the final output of a listener chain from its original boundary', () => {
  const schema = {
    type: 'object',
    properties: {
      a: { type: JSON_VALUE_TYPES },
      b: { type: JSON_VALUE_TYPES },
    },
  };
  const before = play(schema, { a: 0, b: 0 });
  const caller = step(schema, before.state, { path: '/a', value: 1 });
  expect(observeEdge(before.state, caller).values).toEqual(['', '/a']);
  const listener = step(schema, caller.state, { path: '/b', value: 2 });
  expect(observeEdge(caller.state, listener).values).toEqual(['', '/b']);
  expect(observeEdge(before.state, listener)).toEqual({
    values: ['', '/a', '/b'],
    liveness: [],
    types: [],
    interactionResets: [],
    onChangeCount: 1,
  });
});
