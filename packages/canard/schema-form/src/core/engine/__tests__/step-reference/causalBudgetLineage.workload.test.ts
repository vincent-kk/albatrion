import { expect, it } from 'vitest';

import { unchangedBudgetForms } from './fixtures/causalBudgetForms';
import { observeCausalBudget } from './fixtures/observeCausalBudget';

it.each([
  { index: 0, phase: 'materialize', charges: 64, path: '/next'.repeat(66) },
  { index: 1, phase: undefined, charges: 100 },
  { index: 2, phase: undefined, charges: 114 },
  { index: 3, phase: 'inject', charges: 64, path: '/rows/64' },
  { index: 4, phase: undefined, charges: 65 },
  { index: 5, phase: 'inject', charges: 128, path: '/a' },
])(
  'keeps the path limit and independent origins for witness $index',
  (expected) => {
    const form = unchangedBudgetForms[expected.index];
    if (!form) throw new Error('Missing lineage witness');
    const { charges, result } = observeCausalBudget(form);
    expect(charges, form.name).toBe(expected.charges);
    expect(result.error?.kind, form.name).toBe(expected.phase);
    expect(
      result.error?.members.map(({ path, origin }) => [path, origin]),
    ).toEqual(expected.path ? [[expected.path, undefined]] : undefined);
  },
);
