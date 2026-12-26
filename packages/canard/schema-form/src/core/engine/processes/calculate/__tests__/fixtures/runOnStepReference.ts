import { expect } from 'vitest';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import { followStepReference } from './followStepReference';

/**
 * Run one public history while the model's reference replays every operation it settles, then require agreement.
 * The reference's readings are the external expected values of the history: outputs, live fields, types, default
 * marks, derived keys, reports and kept sources after every operation, or what `compare` selects. The history's own
 * assertions cover what the reference does not publish. When both fail, the error names both differences.
 * The reference emits no engine-facing node kind, strategy or callback schema path here, so each unit tests those directly.
 * @param schema - Authored record schema of the one tree the history builds; it must stay inside the reference's subset
 * @param history - Builds the tree from `schema`, applies public operations and asserts the remaining readings
 * @param options - `compare`: a narrower comparison of one operation, for a form whose other readings the adapter
 * cannot compare; `switches`: reference settings the form needs, such as the condition provider for `if` schemas
 * @returns What the history returns
 */
export function runOnStepReference<Result>(
  schema: BlueprintSchema,
  history: () => Result,
  options: {
    compare?: Parameters<typeof followStepReference>[1];
    switches?: Parameters<typeof followStepReference>[2];
  } = {},
): Result {
  const follower = followStepReference(
    schema,
    options.compare,
    options.switches,
  );
  try {
    let result: Result;
    try {
      result = history();
    } catch (error) {
      try {
        follower.check();
      } catch (difference) {
        throw new Error(
          `${String(error)}\nand the engine differs from the reference: ${String(difference)}`,
        );
      }
      throw error;
    }
    follower.check();
    expect(follower.outside, 'the form stays inside the reference').toBe(
      undefined,
    );
    expect(follower.compared).toBeGreaterThan(0);
    return result;
  } finally {
    follower.restore();
  }
}
