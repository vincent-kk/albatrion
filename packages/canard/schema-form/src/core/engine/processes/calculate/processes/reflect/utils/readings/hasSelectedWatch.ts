import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readBoundEngine } from '../../../../structures/binding/utils/readBoundEngine';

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
  return selections?.some(({ watch }) => watch !== undefined) === true;
};
