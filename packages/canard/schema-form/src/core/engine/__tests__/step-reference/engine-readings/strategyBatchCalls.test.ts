import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { createStrategyCallLog } from './fixtures/strategy/createStrategyCallLog';

it('compares both member calls and the empty closing interval', () => {
  const log = createStrategyCallLog();
  const observed = compareStrategyHistory({
    name: 'two reversible handler calls',
    schema: {
      type: 'object',
      properties: {
        s: { type: 'string', controls: { injectTo: log.capture(() => ({})) } },
      },
    },
    data: { s: 'A' },
    operations: [
      {
        kind: 'batch',
        writes: [
          { path: '/s', value: 'B' },
          { path: '/s', value: 'A' },
        ],
      },
    ],
    boundaries: 4,
    takeCalls: log.take,
  });
  expect(observed.comparedCount).toBe(4);
  expect(observed.differences).toStrictEqual([]);
});
