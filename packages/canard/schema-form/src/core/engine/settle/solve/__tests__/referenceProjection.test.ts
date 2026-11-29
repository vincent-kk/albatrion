import { vi } from 'vitest';

import '../../../__tests__/step-reference/inactiveItemPlaceholders.test';
import '../../../__tests__/step-reference/mixedContainerChildren.test';
import '../../../__tests__/step-reference/outputProjection.test';
import '../../../__tests__/step-reference/virtualGroups.test';

vi.mock('../../../__tests__/step-reference/step', async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import('../../../__tests__/step-reference/step')
    >();
  const { compareStep } = await import('./reference/compareStep');
  return { step: compareStep(original.step) };
});
