import { readAcceptedValue } from '../../../../behaviors';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import type { WriteStep } from '../../../types/writeStep';
import { hasSource } from '../../../utils/readings/hasSource';
import { isMisfitSource } from '../../../utils/readings/isMisfitSource';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readSourceContainer } from '../../../utils/sources/readSourceContainer';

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

  const raw = readOwnValue(source, field.hasSplitLayout ? field.types : []);
  return isMisfitSource(
    source.path,
    field.types,
    raw,
    readAcceptedValue(raw, field.types),
    hasSource(raw, source.rawContainer),
  );
}

/**
 * Read only the source kind when checking acceptance of a split envelope.
 * @param source - Current source with its storage envelopes
 * @param types - Selected kinds when layouts have separate contents
 * @returns Raw scalar or representative of the stored container kind
 */
function readOwnValue(
  source: FieldSource,
  types: Parameters<typeof readSourceContainer>[1],
): ModelValue {
  if (source.value !== undefined || source.storage !== 'split')
    return source.value;
  const kind = readSourceContainer(source, types);
  if (kind === 'object') return source.object;
  return kind === 'array' && source.array ? [] : undefined;
}
