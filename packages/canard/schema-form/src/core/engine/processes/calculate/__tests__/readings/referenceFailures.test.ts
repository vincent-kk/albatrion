import { vi } from 'vitest';

import '../../../../__tests__/step-reference/derivedFailureStaleness.test';
import '../../../../__tests__/step-reference/itemFoldLoop.test';
import '../../../../__tests__/step-reference/scopedDeclarationFailures.test';

vi.mock('../../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});
