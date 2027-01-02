import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';

it('does not associate a revived field with a pre-reset inactive lifetime', () => {
  const result = compareStrategyHistory({
    name: 'hidden form reset',
    schema: {
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        p: {
          type: 'object',
          controls: { active: '../show' },
          properties: { list: { type: 'array', items: { type: 'number' } } },
        },
      },
    },
    data: { show: true, p: { list: [1] } },
    operations: [
      { path: '/show', value: false },
      { kind: 'form-reset', value: { show: false } },
      { path: '/show', value: true },
    ],
    boundaries: 4,
  });
  expect(result.comparedCount).toBe(4);
  expect(result.differences).toStrictEqual([]);
});
