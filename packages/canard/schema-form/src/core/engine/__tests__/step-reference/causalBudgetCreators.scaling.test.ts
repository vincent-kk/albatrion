import { expect, it } from 'vitest';

import { resetBudgetRows } from './fixtures/causalBudgetCreators';
import { observeCausalBudget } from './fixtures/observeCausalBudget';
import { step } from './step';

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
