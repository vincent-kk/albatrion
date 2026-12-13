// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { FieldPath } from '../../../../../../types/address';
import type { ModelValue } from '../../../../../../types/modelData';
import type { SolveInput } from '../../../../../../types/solve';
import { isWithinPath } from '../../../../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../../../../utils/readings/readPathValue';
import { mergeObjectValue } from '../../../../../../utils/writes/mergeObjectValue';
import { writePath } from '../../../../../../utils/writes/writePath';

/**
 * Compose an entering occurrence's input from the effective writes in this step.
 * @param writes - Payloads, target addresses and written places in application order.
 * @param path - The occurrence to which a candidate is admitted.
 * @returns The source attributed to that occurrence, including a possible clear.
 */
export function readSuppliedPortion(
  writes: SolveInput['provenance'],
  path: FieldPath,
): ModelValue {
  let result: ModelValue;
  for (const write of writes) {
    const { path: target, suppliedValue, mode } = write;
    if (isWithinPath(target, path)) {
      const supplied = write.suppliedPaths.some(
        (place) => place.length === path.length && isWithinPath(place, path),
      );
      if (supplied) {
        const portion = readPathValue(suppliedValue, path.slice(target.length));
        result = mode === 'merge' ? mergeObjectValue(result, portion) : portion;
      } else if (mode === 'replace') result = undefined;
    } else if (isWithinPath(path, target)) {
      const relative = target.slice(path.length);
      const portion =
        mode === 'merge'
          ? mergeObjectValue(readPathValue(result, relative), suppliedValue)
          : suppliedValue;
      result = writePath(result, relative, portion);
    }
  }
  return result;
}
