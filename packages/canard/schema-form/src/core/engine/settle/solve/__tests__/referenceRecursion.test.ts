import { vi } from 'vitest';

import '../../../__tests__/step-reference/referenceTemplates.test';
import '../../../__tests__/step-reference/ruleLifetimeAndFormulaRecovery.test';

vi.mock('../../../__tests__/step-reference/step', async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import('../../../__tests__/step-reference/step')
    >();
  const { compareStep } = await import('./reference/compareStep');
  return { step: compareStep(original.step) };
});
