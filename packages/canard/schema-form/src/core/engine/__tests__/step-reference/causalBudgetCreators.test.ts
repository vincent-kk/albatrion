import { expect, it } from 'vitest';

import {
  computedBudgetRows,
  nestedBudgetDemand,
  pairedBudgetArrays,
  resetBudgetRows,
} from './fixtures/causalBudgetCreators';
import { observeCausalBudget } from './fixtures/observeCausalBudget';
import { step } from './step';

it('makes the extending write own unaddressed array positions', () => {
  const { charges, layers, result } = observeCausalBudget(
    pairedBudgetArrays(true),
  );
  expect([layers + 1, charges, result.error?.kind]).toEqual([
    10,
    766,
    'inject',
  ]);
  expect(result.error?.members.map(({ path }) => path)).toEqual(
    Array.from({ length: 512 }, (_, index) => '/b/' + (255 + index)),
  );
  expect(new Set(result.error?.members.map(({ origin }) => origin))).toEqual(
    new Set(['/b/1']),
  );
});

it('keeps the contiguous pair at 1,023 admitted invocations', () => {
  const { charges, layers, result } = observeCausalBudget(
    pairedBudgetArrays(false),
  );
  expect([layers + 1, charges, result.error?.kind]).toEqual([
    11,
    1023,
    'inject',
  ]);
});

it('passes rule-write ancestry to computed items', () => {
  const { charges, layers, result } = observeCausalBudget(computedBudgetRows);
  expect([layers + 1, charges, result.error?.kind]).toEqual([65, 64, 'inject']);
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/rows/64']);
});

it('passes admitted ancestry through an ordinary enclosing holder', () => {
  const { charges, result } = observeCausalBudget(nestedBudgetDemand);
  expect(charges).toBe(64);
  expect(result.error?.kind).toBe('materialize');
});

it('starts each settlement with a fresh budget on the same seed lifetime', () => {
  const first = observeCausalBudget(resetBudgetRows);
  let calls = 0;
  const second = step(
    resetBudgetRows.schema,
    first.result.state,
    { path: '/rows/0', value: 1000 },
    {},
    0,
    (event) => {
      if (event.kind === 'inject') calls += event.calls.length;
    },
  );
  expect(first.result.error).toBeUndefined();
  expect(second.error).toBeUndefined();
  expect(first.charges).toBe(511);
  expect(calls).toBe(511);
  expect(second.readings.get('/rows/0')?.instance).toBe(
    first.result.readings.get('/rows/0')?.instance,
  );
});
