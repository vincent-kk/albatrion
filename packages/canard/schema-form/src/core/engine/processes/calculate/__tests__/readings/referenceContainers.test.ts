import { vi } from 'vitest';

import '../../../../__tests__/step-reference/emptyLeafSources.test';
import '../../../../__tests__/step-reference/formOutputReaders.test';
import '../../../../__tests__/step-reference/itemFolds.test';

vi.mock('../../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});
