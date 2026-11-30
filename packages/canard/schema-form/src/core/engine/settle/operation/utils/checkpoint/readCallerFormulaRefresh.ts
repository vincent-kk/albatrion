import type { InstanceId } from '../../../types/address';
import type { SolveResult } from '../../../types/solve';
import type { WriteStep } from '../../../types/writeStep';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readWorkingValue } from '../writes/readWorkingValue';

/**
 * Identify inputs a completed formula rewrote after the caller's whole write.
 * @param caller - Effective applied writes over the operation's starting readings
 * @param solved - First complete solution and its actual formula advances
 * @returns Lifetimes requiring a Refresh even if the published value did not change
 */
export function readCallerFormulaRefresh(
  caller: WriteStep,
  solved: Extract<SolveResult, { kind: 'solved' }>,
): readonly InstanceId[] {
  const whole = caller.applied.filter(
    ({ invalidatesDescendants }) => invalidatesDescendants,
  );
  if (!whole.length) return [];
  return solved.derivedAdvance.flatMap(({ instance, value }) => {
    if (value === undefined) return [];
    const field = solved.view.fields.get(instance);
    if (
      !field ||
      !whole.some(
        ({ path }) =>
          path.length < field.path.length && isWithinPath(path, field.path),
      )
    )
      return [];
    return sameModelValue(readWorkingValue(caller, field.path), value)
      ? []
      : [instance];
  });
}
