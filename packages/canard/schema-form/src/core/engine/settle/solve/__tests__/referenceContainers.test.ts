import { vi } from 'vitest';

import '../../../__tests__/step-reference/emptyLeafSources.test';
import '../../../__tests__/step-reference/formOutputReaders.test';
import '../../../__tests__/step-reference/itemFolds.test';

vi.mock('../../../__tests__/step-reference/step', async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import('../../../__tests__/step-reference/step')
    >();
  const { compareStep } = await import('./reference/compareStep');
  return { step: compareStep(original.step) };
});
