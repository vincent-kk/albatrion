import { expect, it } from 'vitest';

import { computedBudgetRows, pairedBudgetArrays } from './fixtures/causalBudgetCreators';
import { observeCausalBudget } from './fixtures/observeCausalBudget';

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
