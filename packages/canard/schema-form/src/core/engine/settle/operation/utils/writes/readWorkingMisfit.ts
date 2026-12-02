import type { FieldSource } from '../../../types/sourceState';
import type { WriteStep } from '../../../types/writeStep';
import { isMisfitSource } from '../../../utils/readings/isMisfitSource';
import { isWithinPath } from '../../../utils/readings/isWithinPath';

/**
 * Judge the bound working source under the step's fixed field selection.
 * @param step - Current overlay and the committed liveness and types it started with
 * @param source - Addressed binding resolved from the working source store
 * @returns Whether the target is live and rejects its source after earlier writes
 */
export function readWorkingMisfit(
  step: WriteStep,
  source: FieldSource,
): boolean {
  if (source.instance === undefined) return false;
  const field = step.baseline.fields.get(source.instance);
  if (field === undefined) return false;
  if (step.applied.length === 0) return field.isMisfit === true;
  if (
    field.terminalSource &&
    !step.applied.some(({ path }) => isWithinPath(path, source.path))
  )
    return field.isMisfit === true;

  return isMisfitSource(source.path, field.types, source);
}
