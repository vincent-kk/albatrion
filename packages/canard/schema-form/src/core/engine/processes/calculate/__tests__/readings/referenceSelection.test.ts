import { vi } from 'vitest';

import '../../../../__tests__/step-reference/branchSelectors.test';
import '../../../../__tests__/step-reference/conditionProvider.test';
import '../../../../__tests__/step-reference/declarationOrder.test';
import '../../../../__tests__/step-reference/defaultPlacement.test';
import '../../../../__tests__/step-reference/gateConjunction.test';
import '../../../../__tests__/step-reference/typeIntersection.test';
import '../../../../__tests__/step-reference/typingGateReads.test';

vi.mock('../../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});
