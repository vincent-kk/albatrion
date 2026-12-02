import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { flag } from './fixtures/strategy/strategySchemas';
import { strategySwitchSchema } from './fixtures/strategy/strategySwitchSchema';
import type { StrategyHistory } from './fixtures/strategy/types';

it('keeps a key matching a virtual group inside the terminal payload at opening', () => {
  const form: StrategyHistory = {
    name: 'opening preserves a terminal payload key matching a virtual group',
    schema: strategySwitchSchema(
      {
        type: 'object',
        properties: {
          r: {
            type: 'object',
            properties: { a: { type: 'string' }, b: { type: 'string' } },
            options: { virtual: { group: { fields: ['a', 'b'] } } },
          },
        },
        allOf: [
          {
            controls: { active: '/inner' },
            properties: { r: { options: { terminal: true } } },
          },
        ],
      },
      { inner: flag },
    ),
    data: { close: true, inner: true, p: {} },
    operations: [
      { path: '/p', value: { r: { a: 'A', group: 'payload' } } },
      { path: '/close', value: false },
    ],
    boundaries: 3,
  };
  const observed = compareStrategyHistory(form, 'selected');
  expect(observed.referenceCount).toBe(form.boundaries);
  expect(observed.comparedCount).toBe(form.boundaries);
  expect(observed.differences).toEqual([]);
});
