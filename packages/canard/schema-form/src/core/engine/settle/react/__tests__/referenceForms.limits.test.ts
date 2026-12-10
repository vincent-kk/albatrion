import { afterAll, expect } from 'vitest';

import { comparisonStats } from './fixtures/comparisonStats';
import './fixtures/observeReference';

// Load the limits halves of the canonical suites (referenceForms.test.ts loads their behavior files)
// after Vitest has installed the reaction observers.
await import('../../../__tests__/step-reference/arrayIdentityAndRuleBudgets.limits.test');
await import('../../../__tests__/step-reference/defaultBudget.limits.test');
await import('../../../__tests__/step-reference/referenceTemplates.limits.test');

afterAll(() => {
  expect(comparisonStats.defaultDecisions).toBeGreaterThan(0);
  expect(comparisonStats.layers).toBeGreaterThan(0);
  process.stdout.write(JSON.stringify(comparisonStats) + '\n');
});
