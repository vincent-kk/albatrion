// Installed by Vitest in the test worker before the source fixture loads; the module mock below
// counts only while measureScenario has armed `measurement.current`.
import { vi } from 'vitest';

import { compareReadings } from '../../../changed-set/fixtures/readings/compareReadings';
import { isSameProducedValue } from '../../../changed-set/fixtures/equality/isSameProducedValue';
import type { FieldReading } from '../../../../settle/types/solvedState';
import { measurement } from './counts';

/**
 * Live readings of the measured operation's solved Solves against the preceding view's reading
 * of the same lifetime. The test that imports this module resets every count before each
 * measurement.
 */
export const keptCounts = {
  /** Live readings that are the preceding view's object for the same lifetime. */
  readingsKept: 0,
  /**
   * Live readings equal in every member to the preceding view's reading of the same lifetime:
   * model values by the strict producing equality, every other member by content. Counted by the
   * test, independently of the engine's own comparison.
   */
  readingsEqual: 0,
  /** Live readings of the solved Solves. */
  liveReadings: 0,
};

/** Model value members, compared by the strict producing equality. */
const MODEL_VALUE_MEMBERS = ['value', 'output', 'localOutput', 'layoutSource'] as const;

/**
 * Decide whether a reading equals the preceding one in every member.
 * @param before - Reading of the preceding view
 * @param after - Reading of the current view
 * @returns Whether no member differs
 */
function isEqualReading(before: FieldReading, after: FieldReading): boolean {
  if (compareReadings(before, after, () => true).some(({ kind }) => kind === 'content'))
    return false;
  return MODEL_VALUE_MEMBERS.every((member) => isSameProducedValue(before[member], after[member])) &&
    isSameProducedValue(before.terminalSource?.value, after.terminalSource?.value);
}

vi.mock('../../../../settle/solve', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../settle/solve')>();
  const solve: typeof actual.solve = (input) => {
    const result = actual.solve(input);
    if (!measurement.current || result.kind !== 'solved') return result;
    const previous = input.canonicalBindings?.previous?.fields;
    for (const [instance, reading] of result.view.fields) {
      keptCounts.liveReadings++;
      const before = previous?.get(instance);
      if (before === reading) keptCounts.readingsKept++;
      if (before && isEqualReading(before, reading)) keptCounts.readingsEqual++;
    }
    return result;
  };
  return { ...actual, solve };
});
