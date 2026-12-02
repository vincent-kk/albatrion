import { expect, it } from 'vitest';

import { compareStrategyHistory } from './fixtures/strategy/compareStrategyHistory';
import { terminalChildOpening } from './fixtures/strategy/terminalChildOpening';

it('matches every reading when an opening admits an opaque child', () => {
  const { comparedCount, differences, referenceCount } = compareStrategyHistory(
    terminalChildOpening,
    'selected',
  );

  expect(referenceCount).toBe(terminalChildOpening.boundaries);
  expect(comparedCount).toBe(referenceCount);
  expect(differences).toEqual([]);
});
