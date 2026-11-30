import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { WriteStep } from '../../../types/writeStep';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { writePath } from './writePath';

/**
 * Read a target over the prior solved output plus earlier writes of this step.
 * @param step - Current write transaction
 * @param path - Typed data address to compare
 * @returns Same-step reading, with no evaluation of provisional liveness
 */
export function readWorkingValue(step: WriteStep, path: FieldPath): ModelValue {
  let value = readPathValue(step.baseline.output, path);
  for (const write of step.applied) {
    if (isWithinPath(write.path, path))
      value = readPathValue(write.value, path.slice(write.path.length));
    else if (isWithinPath(path, write.path))
      value = writePath(value, write.path.slice(path.length), write.value);
  }
  return value;
}
