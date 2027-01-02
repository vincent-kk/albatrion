import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readBoundEngine } from '../../../../structures/binding/utils/readBoundEngine';
import type { Reading } from '../../../../structures/contract/types/calculator';

/** The answer by the declarations that apply. A write that turns no condition of a field leaves its list, and so its answer. */
const watching = new WeakMap<Reading['selections'], boolean>();

/**
 * Tell whether a declaration that applies at a field now states a watch. It asks the engine's reading, so the merged
 * schema of a field that watches nothing is not put together for the question.
 * @param node - Live record that has installed a reading
 * @returns Whether any selected declaration states one, whichever type it is written for
 */
export const hasSelectedWatch = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean => {
  const binding = readBoundEngine(node)?.binding;
  const ref = binding?.refs.get(node);
  const selections =
    ref === undefined ? undefined : binding?.readings.get(ref)?.selections;
  if (!selections) return false;
  const knownAnswer = watching.get(selections);
  if (knownAnswer !== undefined) return knownAnswer;
  const hasWatch = selections.some(({ watch }) => watch !== undefined);
  watching.set(selections, hasWatch);
  return hasWatch;
};
