import { expect, it } from 'vitest';

import { branchingBudgetForms } from '../step-reference/fixtures/causalBudgetForms';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';

const measuredForms = branchingBudgetForms.filter(
  ({ name }) => !name.startsWith('4 '),
);

it.each(measuredForms)(
  'matches the reference budget for $name',
  (form) => {
    const spies = spySettlement();
    try {
      const result = runForm(
        {
          ...form,
          operations: form.write ? [form.write] : undefined,
        },
        spies,
        undefined,
        120_000,
      );
      expect(result.differences).toEqual([]);
      expect(result.outside).toBeUndefined();
    } finally {
      spies.restore();
    }
  },
  120_000,
);
