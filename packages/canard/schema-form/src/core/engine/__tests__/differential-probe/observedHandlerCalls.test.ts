import { expect, it } from 'vitest';

import { compareStrategyHistory } from '../step-reference/engine-readings/fixtures/strategy/compareStrategyHistory';
import { causalBudgetRows } from '../step-reference/fixtures/causalBudgetRows';
import { spySettlement } from './engine/spySettlement';
import { runForm } from './runForm';
import type { ProbeForm } from './types';

/** One supplied row starts an append chain, stopped before firing row 64. */
const chain = {
  name: 'discarded append chain calls',
  schema: causalBudgetRows(1),
  data: { rows: [] },
  operations: [{ kind: 'push', path: '/rows', value: 0 }],
} satisfies ProbeForm;

it('counts all 64 admitted calls and omits the refused call in the probe', () => {
  const spies = spySettlement();
  try {
    const observed = runForm(chain, spies);
    expect(
      observed.differences.filter(({ channel }) => channel === 'handler count'),
    ).toStrictEqual([]);
    expect(observed.work[1].handlers).toStrictEqual(
      Object.fromEntries(
        Array.from({ length: 64 }, (_, index) => ['/rows/' + index, 1]),
      ),
    );
  } finally {
    spies.restore();
  }
});

it('counts discarded calls by live call-time address in strategy history', () => {
  const observed = compareStrategyHistory({ ...chain, boundaries: 2 });
  expect(
    observed.differences.filter(({ channel }) => channel === 'handlerCalls'),
  ).toStrictEqual([]);
});
