import { expect, it } from 'vitest';

import {
  computedBudgetRows,
  nestedBudgetDemand,
  pairedBudgetArrays,
  resetBudgetRows,
} from '../step-reference/fixtures/causalBudgetCreators';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';

it.each([
  pairedBudgetArrays(true),
  pairedBudgetArrays(false),
  computedBudgetRows,
  nestedBudgetDemand,
  resetBudgetRows,
])(
  'matches lineage for $name',
  (form) => {
    const spies = spySettlement();
    try {
      const result = runForm(
        {
          ...form,
          operations:
            form === resetBudgetRows
              ? [
                  { kind: 'push', path: '/rows', value: 0 },
                  { path: '/rows/0', value: 1000 },
                ]
              : form.write
                ? [form.write]
                : undefined,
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
