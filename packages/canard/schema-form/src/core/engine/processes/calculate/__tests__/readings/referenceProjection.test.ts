import { vi } from 'vitest';

import '../../../../__tests__/step-reference/inactiveItemPlaceholders.test';
import '../../../../__tests__/step-reference/mixedContainerChildren.test';
import '../../../../__tests__/step-reference/outputProjection.test';
import '../../../../__tests__/step-reference/virtualGroups.test';

vi.mock('../../../../__tests__/step-reference/step', async (importOriginal) => {
  const { compareStep } = await import('./reference/compareStep');
  const original =
    await importOriginal<
      typeof import('../../../../__tests__/step-reference/step')
    >();
  return { step: compareStep(original.step) };
});
