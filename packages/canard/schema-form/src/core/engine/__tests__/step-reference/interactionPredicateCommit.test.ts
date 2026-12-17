import { expect, it } from 'vitest';

import { step } from './step';

it('uses the committed context and records a false-to-true clear once', () => {
  const schema = {
    type: 'object',
    properties: {
      value: { type: 'string', controls: { resetInteraction: '@.clear' } },
      other: { type: 'number' },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { value: 'text' },
    context: { clear: false },
  });
  const changed = step(schema, loaded.state, {
    kind: 'context',
    value: { clear: true },
  });
  expect(changed.interactionResets).toEqual([
    loaded.readings.get('/value')?.instance,
  ]);
  const equalPredicate = step(schema, changed.state, {
    path: '/other',
    value: 1,
  });
  expect(equalPredicate.interactionResets).toBeUndefined();
});

it('uses the rebound array position for each surviving predicate after removal', () => {
  const schema = {
    type: 'array',
    items: {
      type: 'string',
      controls: { resetInteraction: '../0 === "clear"' },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: ['stay', 'clear', 'keep'],
  });
  const moved = step(schema, loaded.state, {
    kind: 'remove',
    path: '',
    index: 0,
  });
  expect(moved.readings.get('')?.output).toEqual(['clear', 'keep']);
  expect(moved.interactionResets).toEqual([
    loaded.readings.get('/1')?.instance,
    loaded.readings.get('/2')?.instance,
  ]);
});

it('attempts a failing attached predicate again after an unrelated edit', () => {
  const schema = {
    type: 'object',
    properties: {
      value: { type: 'string', controls: { resetInteraction: '@.test()' } },
      other: { type: 'number' },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { value: 'text' },
    context: { test: () => false },
  });
  const failing = step(schema, loaded.state, {
    kind: 'context',
    value: {
      test() {
        throw new Error('predicate failed');
      },
    },
  });
  const report = {
    kind: 'resetInteraction',
    path: '/value',
    cause: new Error('predicate failed'),
  };
  expect(failing.failures).toEqual([expect.objectContaining(report)]);
  const retried = step(schema, failing.state, { path: '/other', value: 1 });
  expect(retried.failures).toEqual([expect.objectContaining(report)]);
  expect(retried.interactionResets).toBeUndefined();
  const recovered = step(schema, retried.state, {
    kind: 'context',
    value: { test: () => true },
  });
  expect(recovered.failures).toBeUndefined();
  expect(recovered.interactionResets).toEqual([
    loaded.readings.get('/value')?.instance,
  ]);
});

it('clears again on scoped initialization with a true predicate', () => {
  const schema = {
    type: 'object',
    properties: {
      value: { type: 'string', controls: { resetInteraction: '@.clear' } },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { value: 'text' },
    context: { clear: true },
  });
  const instance = loaded.readings.get('/value')?.instance;
  expect(loaded.interactionResets).toEqual([instance]);
  const reset = step(schema, loaded.state, { kind: 'reset', path: '/value' });
  expect(reset.readings.get('/value')?.instance).toBe(instance);
  expect(reset.interactionResets).toEqual([instance]);
});
