import { atOrBelow } from '../../../../__tests__/step-reference/atOrBelow';
import type { defaultDependencies } from '../../../../__tests__/step-reference/defaultDependencies';
import type { Field } from '../../../../__tests__/step-reference/types';
import type { DefaultDependency } from '../../../types/solvedState';
import { readFieldPath } from './readFieldPath';

/**
 * Bind the reference's transitive Solve reads to direct waits between default slots.
 * @param fields - Projection layout used to read the reference prerequisites.
 * @param selections - Reference selectors and their transitive declaration dependencies.
 * @returns Slot edges before computing ancestor waits or the closure through pending defaults.
 */
export function readDefaultDependencies(
  fields: Field[],
  selections: ReturnType<typeof defaultDependencies>,
): DefaultDependency[] {
  return fields.flatMap((waiting) => {
    const inputs = selections.get(waiting.path);
    if (!inputs) return [];
    return fields.flatMap((prerequisite) => {
      for (const input of inputs)
        if (
          atOrBelow(input, prerequisite.path) ||
          atOrBelow(prerequisite.path, input)
        )
          return [
            {
              waiting: readFieldPath(waiting),
              waitingSlot: String(waiting.slot.id),
              prerequisite: readFieldPath(prerequisite),
              prerequisiteSlot: String(prerequisite.slot.id),
            },
          ];
      return [];
    });
  });
}
