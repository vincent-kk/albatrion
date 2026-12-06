import type { ProjectedField } from '../../../../types/projectedField';
import type { CheckpointRow } from '../../candidate/rows/CheckpointRow';
import { OccurrenceFlag } from '../../candidate/rows/CheckpointRow';
import { canKeepScalarReading } from '../../../view/canKeepScalarReading';
import { readFieldSettings } from '../../../view/readFieldSettings';
import type { PublicationField } from '../PublicationField';

/**
 * Record native aliases that can differ from the selected predecessor reading.
 * @param row - Predecessor occurrence for the same installed lifetime
 * @param field - Native child already reached by container assembly
 * @returns Distinct references and, when known, the remaining condition for reusing the prior payload.
 */
export function readNativePublicationInputs(
  row: CheckpointRow, field: ProjectedField,
): PublicationField['native'] {
  const { types, rank, source } = field;
  const previous = row.reading;
  if (!previous || (previous.types === types && row.nativeTypes === types &&
    previous.rank === rank && row.nativeRank === rank)) return undefined;
  let readsFlag = false;
  const preserves = !!(row.flags & OccurrenceFlag.LocalReading) && !field.hasChildLayout &&
    canKeepScalarReading(previous, field, previous.parent, previous.output,
      readFieldSettings(field, undefined, undefined), () => { readsFlag = true; return undefined; });
  return {
    instance: previous.instance, slot: source.slot, types, rank,
    ...(preserves && !readsFlag && { canKeepReading: { output: previous.output } }),
  };
}
