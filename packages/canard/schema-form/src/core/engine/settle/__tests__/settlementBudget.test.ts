import { expect, it } from 'vitest';

import { CHARGE_BUDGET } from '../../__tests__/step-reference/chargeBudget';
import { SETTLEMENT_BUDGET } from '../utils/budget/settlementBudget';
import { SUPPLIED_RECURSIVE_DEPTH } from '../utils/loadProtection/suppliedRecursiveDepth';

it('gives the engine the reference budget and the supplied recursive depth of 512 that MODEL.md documents', () => {
  expect(SETTLEMENT_BUDGET).toBe(CHARGE_BUDGET);
  expect(SUPPLIED_RECURSIVE_DEPTH).toBe(512);
});
