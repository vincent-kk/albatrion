import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { replayReferenceStrategy } from './fixtures/strategy/replayReferenceStrategy';
import type { StrategyHistory } from './fixtures/strategy/types';

it('compares a subtree reset without reporting a predicate clear', () => {
  const form: StrategyHistory = {
    name: 'plain subtree reset',
    schema: {
      type: 'object',
      properties: {
        b: { type: 'object', properties: { c: { type: 'string' } } },
      },
    },
    data: { b: { c: 'value' } },
    operations: [{ kind: 'reset', path: '/b' }],
    boundaries: 2,
  };
  expect(compareStrategyHistory(form, 'public')).toEqual({
    referenceCount: 2,
    comparedCount: 2,
    differences: [],
  });
});

it('compares predicate clears in the batch member and the outer boundary', () => {
  const form: StrategyHistory = {
    name: 'predicate clear in a batch',
    schema: {
      type: 'object',
      properties: {
        b: {
          type: 'object',
          controls: { resetInteraction: true },
          properties: { c: { type: 'string' } },
        },
        flag: { type: 'boolean' },
      },
    },
    data: { b: { c: 'value' }, flag: false },
    operations: [
      {
        kind: 'batch',
        writes: [
          { kind: 'reset', path: '/b' },
          { path: '/flag', value: true },
        ],
      },
    ],
    boundaries: 4,
  };
  const [, batch] = replayReferenceStrategy(form, 'public');
  expect(
    batch.steps.map(
      ({ observations }) => observations.get('')?.interactionResets,
    ),
  ).toEqual([['/b'], []]);
  expect(batch.delivered.observations.get('')?.interactionResets).toEqual([
    '/b',
  ]);
  expect(compareStrategyHistory(form, 'public')).toEqual({
    referenceCount: 4,
    comparedCount: 4,
    differences: [],
  });
});
