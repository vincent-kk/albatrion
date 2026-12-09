import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import type { WriteStep } from '../../../types/writeStep';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { readFieldAtSlot } from '../../../utils/sources/readFieldAtSlot';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { writePath } from './writePath';

/**
 * Read a target over the prior solved output plus earlier writes of this step.
 * @param step - Current write transaction
 * @param path - Typed data address to compare
 * @param terminal - Bound terminal when a merge needs its local or retained base
 * @returns Same-step reading, with no evaluation of provisional liveness
 */
export function readWorkingValue(
  step: WriteStep,
  path: FieldPath,
  terminal?: {
    template: BlueprintNode;
    layouts: readonly BlueprintNode[];
    source: FieldSource;
  },
): ModelValue {
  let value = readPathValue(step.baseline.output, path);
  if (terminal) {
    const { template, layouts, source } = terminal;
    const field = readFieldAtSlot(step.baseline, source);
    if (!field)
      return readInstalledSource(step.sources, template, source, layouts);
    value = field.value;
  }
  for (const write of step.applied) {
    if (isWithinPath(write.path, path))
      value = readPathValue(write.value, path.slice(write.path.length));
    else if (isWithinPath(path, write.path))
      value = writePath(value, write.path.slice(path.length), write.value);
  }
  return value;
}
