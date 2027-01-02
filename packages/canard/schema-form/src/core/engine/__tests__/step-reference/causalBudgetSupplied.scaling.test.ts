import { expect, it } from 'vitest';

import { realisticBudgetForms } from './fixtures/causalBudgetForms';
import { observeCausalBudget } from './fixtures/observeCausalBudget';

it.each([
  { prefix: 'R2 supplied', calls: 0 },
  { prefix: 'R3 ', calls: 0 },
  { prefix: 'R4 ', calls: 0 },
  { prefix: 'R5 supplied table with zero', calls: 0 },
  { prefix: 'R5 supplied table with one', calls: 5000 },
  { prefix: 'R5 supplied table with four', calls: 20000 },
])(
  'commits $prefix with independent origins',
  ({ prefix, calls }) => {
    const form = realisticBudgetForms.find(({ name }) =>
      name.startsWith(prefix),
    );
    if (!form) throw new Error('Missing supplied form ' + prefix);
    const { result } = observeCausalBudget(form);
    expect(result.error).toBeUndefined();
    expect(result.calls).toHaveLength(calls);
  },
  120_000,
);
