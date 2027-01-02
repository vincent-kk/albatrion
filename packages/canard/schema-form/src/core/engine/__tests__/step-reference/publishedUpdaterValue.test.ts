import { expect, it, vi } from 'vitest';

import { compareStrategyHistory } from './engine-readings/fixtures/strategy/compareStrategyHistory';
import { step } from './step';
import type { Schema } from './types';

/** A type loop hides an already published branch during the diagnostic sweep. */
const schema: Schema = {
  type: 'object',
  properties: {
    go: { type: 'boolean' },
    p: { type: ['string', 'number'] },
    copy: { type: ['string', 'number'], controls: { derived: '../p' } },
    box: {
      type: 'object',
      controls: { active: '!../go' },
      properties: { a: { type: 'number' } },
    },
  },
  allOf: [
    {
      controls: { active: './go && ./copy === 42' },
      properties: { p: { type: 'string' } },
    },
    {
      controls: { active: '!./go || ./copy !== 42' },
      properties: { p: { type: 'number' } },
    },
  ],
};

it('publishes the composed value of a suspended node for its updater', () => {
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { go: false, p: '42', box: { a: 1 } },
  });
  expect(loaded.readings.get('/box')?.value).toEqual({ a: 1 });
  const failed = step(schema, loaded.state, { path: '/go', value: true });
  expect(failed.error?.kind).toBe('solve');
  expect(failed.readings.get('/box')).toMatchObject({
    isLive: false,
    value: { a: 1 },
    output: undefined,
  });
  expect(failed.readings.get('')?.output).not.toHaveProperty('box');

  const update = vi.fn(() => ({ a: 2 }));
  const edited = step(schema, failed.state, {
    kind: 'update',
    path: '/box',
    update,
  });
  expect(update).toHaveBeenCalledExactlyOnceWith({ a: 1 });
  expect(edited.error?.kind).toBe('solve');
  expect(edited.readings.get('/box')?.value).toEqual({ a: 1 });
  const recovered = step(schema, edited.state, { path: '/go', value: false });
  expect(recovered.readings.get('/box')?.value).toEqual({ a: 2 });
});

it('compares the suspended branch value with the engine record', () => {
  const observed = compareStrategyHistory({
    name: 'suspended branch publication',
    schema,
    data: { go: false, p: '42', box: { a: 1 } },
    operations: [
      { path: '/go', value: true },
      { path: '/go', value: false },
    ],
    boundaries: 3,
  });
  expect(observed).toEqual({
    referenceCount: 3,
    comparedCount: 3,
    differences: [],
  });
});
