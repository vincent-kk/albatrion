import { expect, it } from 'vitest';

import { generateForm } from './generateForm';
import { readScheduledOperation } from './readScheduledOperation';
import { same } from './same';
import { selectGeneratedSeeds } from './selectGeneratedSeeds';
import type { State } from './types';

it.each([
  0, 25, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375,
])('preserves results across schedules for forms beginning at %i', (start) => {
  let hasReorderedCalls = false;
  const seeds = selectGeneratedSeeds(start, Math.min(start + 25, 380), (seed) =>
    generateForm(seed).features,
  );
  for (const seed of seeds) {
    const { schema, operations } = generateForm(seed);
    let state: State | undefined;
    for (const [index, { operation, budget, keep }] of operations.entries()) {
      const message = 'form ' + seed + ', operation ' + index;
      const expected = readScheduledOperation(schema, state, operation, {}, 0);
      for (const schedule of [2, 5, 28, 101]) {
        const actual = readScheduledOperation(
          schema,
          state,
          operation,
          {},
          schedule,
        );
        expect(actual.result, message + ', schedule ' + schedule).toEqual(
          expected.result,
        );
        expect(
          actual.layerMultisets,
          message + ', schedule ' + schedule,
        ).toEqual(expected.layerMultisets);
        hasReorderedCalls ||= !same(actual.calls, expected.calls);
      }
      expect(expected.result.error?.kind, message).toBe(budget);
      for (const { path, value } of keep ?? [])
        expect(
          expected.result.readings.get(path)?.keptSource,
          message + ', ' + path,
        ).toEqual(value);
      state = expected.result.state;
    }
  }
  expect(
    hasReorderedCalls,
    'at least one schedule actually reorders calls',
  ).toBe(true);
});
