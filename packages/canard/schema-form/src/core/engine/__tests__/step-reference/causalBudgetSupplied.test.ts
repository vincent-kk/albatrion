import { expect, it } from 'vitest';

import { realisticBudgetForms } from './fixtures/causalBudgetForms';
import { observeCausalBudget } from './fixtures/observeCausalBudget';

it.each([
  { prefix: 'R2 shared', charges: 129, depth: 129 },
  { prefix: 'R2 separate', charges: 65, depth: 66 },
])(
  'retains the first-refused default for $prefix',
  (expected) => {
    const form = realisticBudgetForms.find(({ name }) =>
      name.startsWith(expected.prefix),
    );
    if (!form) throw new Error('Missing decision tree ' + expected.prefix);
    const { result, charges } = observeCausalBudget(form);
    expect(result.error?.kind).toBe('default');
    expect(result.error?.members[0]?.origin).toBeUndefined();
    expect(result.error?.members[0]?.path).toBe('/left'.repeat(expected.depth));
    expect(charges).toBe(expected.charges);
  },
  120_000,
);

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
