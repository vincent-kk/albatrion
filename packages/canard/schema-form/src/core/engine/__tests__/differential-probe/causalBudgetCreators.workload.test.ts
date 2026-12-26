import { expect, it } from 'vitest';

import { computedBudgetRows, nestedBudgetDemand } from '../step-reference/fixtures/causalBudgetCreators';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';

it.each([
  computedBudgetRows,
  nestedBudgetDemand,
])(
  'matches lineage for $name',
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
        20_000,
      );
      expect(result.differences).toEqual([]);
      expect(result.outside).toBeUndefined();
    } finally {
      spies.restore();
    }
  },
  20_000,
);
