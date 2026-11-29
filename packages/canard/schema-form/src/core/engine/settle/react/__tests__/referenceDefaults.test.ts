import { expect, it } from 'vitest';

import { comparisonStats } from './fixtures/comparisonStats';
import './fixtures/observeReference';

it('matches every default decision of a scalar fill', async () => {
  const { play } = await import('../../../__tests__/step-reference/play');
  const result = play(
    {
      type: 'object',
      properties: { value: { type: 'string', default: 'filled' } },
    },
    {},
  );
  expect(result.readings.get('')?.output).toEqual({ value: 'filled' });
  expect(comparisonStats.defaultDecisions).toBe(2);
});
