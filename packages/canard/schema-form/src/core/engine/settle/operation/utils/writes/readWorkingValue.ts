import type { BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import type { WriteStep } from '../../../types/writeStep';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { readFieldAtSlot } from '../../../utils/sources/readFieldAtSlot';
import { readInstalledSource } from '../../../utils/sources/readInstalledSource';
import { readWriteStrategy } from '../../../utils/sources/readWriteStrategy';
import { writePath } from './writePath';

/**
 * Read a target over the prior solved output plus earlier writes of this step.
 * @param step - Current write transaction
 * @param path - Typed data address to compare
 * @param mergeTarget - Bound template, layouts and source when a merge needs its local base
 * @returns Same-step reading, with no evaluation of provisional liveness
 */
export function readWorkingValue(
  step: WriteStep,
  path: FieldPath,
  mergeTarget?: {
    template: BlueprintNode;
    layouts: readonly BlueprintNode[];
    source: FieldSource;
  },
): ModelValue {
  let value = readPathValue(step.baseline.output, path);
  if (mergeTarget) {
    const { template, layouts, source } = mergeTarget;
    if (
      readWriteStrategy(
        template,
        source,
        step.baseline,
        step.blueprint.useSelectedStrategy,
      ) === 'terminal'
    ) {
      const field = readFieldAtSlot(step.baseline, source);
      if (!field)
        return readInstalledSource(step.sources, template, source, layouts);
      value = field.value;
    }
  }
  for (const write of step.applied) {
    if (isWithinPath(write.path, path))
      value = readPathValue(write.value, path.slice(write.path.length));
    else if (isWithinPath(path, write.path))
      value = writePath(value, write.path.slice(path.length), write.value);
  }
  return value;
}
