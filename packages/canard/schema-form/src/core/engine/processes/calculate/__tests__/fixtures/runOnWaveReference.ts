import { expect } from 'vitest';

import type { BlueprintSchema } from '../../../../structures/blueprint';
import { followWaveReference } from './followWaveReference';

/**
 * Run one public history while the wave reference settles every operation too, and require the same root output, live
 * fields and own values after each. What the reference does not model, such as sources, types and reports, stays with
 * the history's own assertions.
 * @param schema - Authored schema of the one tree the history builds.
 * @param history - Builds the tree from `schema`, applies public operations and asserts the remaining readings.
 * @returns What the history returns.
 * @throws Error when the reference has no counterpart of an operation; none is skipped.
 */
export function runOnWaveReference<Result>(
  schema: BlueprintSchema,
  history: () => Result,
): Result {
  const follower = followWaveReference(schema);
  try {
    const result = history();
    follower.check();
    expect(follower.compared).toBeGreaterThan(0);
    return result;
  } finally {
    follower.restore();
  }
}
