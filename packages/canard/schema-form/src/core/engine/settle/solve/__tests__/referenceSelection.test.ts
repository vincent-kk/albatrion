import { vi } from 'vitest';

import '../../../__tests__/step-reference/branchSelectors.test';
import '../../../__tests__/step-reference/conditionProvider.test';
import '../../../__tests__/step-reference/declarationOrder.test';
import '../../../__tests__/step-reference/defaultPlacement.test';
import '../../../__tests__/step-reference/gateConjunction.test';
import '../../../__tests__/step-reference/typeIntersection.test';
import '../../../__tests__/step-reference/typingGateReads.test';

vi.mock('../../../__tests__/step-reference/step', async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import('../../../__tests__/step-reference/step')
    >();
  const { compareStep } = await import('./reference/compareStep');
  return { step: compareStep(original.step) };
});
