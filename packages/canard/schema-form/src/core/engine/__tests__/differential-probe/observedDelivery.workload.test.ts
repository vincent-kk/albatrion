import { expect, it } from 'vitest';

import { compareStrategyHistory } from '../step-reference/engine-readings/fixtures/strategy/compareStrategyHistory';
import { causalBudgetRows } from '../step-reference/fixtures/causalBudgetRows';

it('compares both strategy budget reports of a batch in member order', () => {
  const observed = compareStrategyHistory({
    name: 'two append chain refusals',
    schema: {
      type: 'object',
      properties: { a: causalBudgetRows(1), b: causalBudgetRows(1) },
    },
    data: { a: { rows: [] }, b: { rows: [] } },
    operations: [
      {
        kind: 'batch',
        writes: [
          { kind: 'push', path: '/a/rows', value: 0 },
          { kind: 'push', path: '/b/rows', value: 0 },
        ],
      },
    ],
    boundaries: 4,
  });
  expect(observed.differences).toStrictEqual([]);
});
