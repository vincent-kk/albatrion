// Installed by Vitest before the flag reading judge loads the engine; the vi.mock wraps the
// product's layout and returns its actual result unchanged, so no product file is edited.
import { vi } from 'vitest';

import { layoutProbe } from './layoutProbe';

vi.mock(
  '../../../../settle/solve/utils/graph/settleLayout',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/graph/settleLayout')
      >();
    const settleLayout: typeof actual.settleLayout = (...args) => {
      const result = actual.settleLayout(...args);
      layoutProbe.onLayout?.(result.root);
      return result;
    };
    return { ...actual, settleLayout };
  },
);
