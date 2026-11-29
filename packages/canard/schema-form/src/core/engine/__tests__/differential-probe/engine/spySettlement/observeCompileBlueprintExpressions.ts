import { vi } from 'vitest';

import type { BlueprintExpression } from '../../../../blueprint';

type Invocation = (context: unknown) => readonly BlueprintExpression[];

const calls = vi.hoisted(() => vi.fn<Invocation>());

/** Invocations of the original compileBlueprintExpressions export during the probe. */
export const compileBlueprintExpressionsCalls = calls;

vi.mock(
  '../../../../blueprint/compileBlueprintExpressions/compileBlueprintExpressions',
  async (load) => {
    const original = await load<{ compileBlueprintExpressions: Invocation }>();
    return {
      ...original,
      compileBlueprintExpressions: calls.mockImplementation(
        original.compileBlueprintExpressions,
      ),
    };
  },
);
