import type { FieldSource } from '../../../../../types/sourceState';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { CheckpointRow } from '../rows/CheckpointRow';
import { OccurrenceFlag } from '../rows/CheckpointRow';

/**
 * Check whether source installation changes a channel read by undecided projection.
 * @param row - Occurrence before installing the selected source
 * @param source - New canonical source of this typed slot
 * @returns Whether the prior layout still proves the read
 */
export function sameCheckpointSource(row: CheckpointRow, source: FieldSource | undefined): boolean {
  const before = row.source;
  if (before === source) return true;
  if (!before || !source || row.flags & OccurrenceFlag.Closing) return false;
  const hasSelectedType = (row.flags & OccurrenceFlag.Live) !== 0 ||
    row.reading?.template === row.template.id;
  return before.slot === source.slot && before.parentSlot === source.parentSlot &&
    before.itemMembership === source.itemMembership &&
    (before.path === source.path || sameModelValue(before.path, source.path, true)) &&
    (before.template === source.template || (hasSelectedType && row.template.id === source.template)) &&
    (before.nodeType === source.nodeType ||
      (before.nodeType === undefined && hasSelectedType && row.template.kind === source.nodeType)) &&
    (before.lastStrategy === source.lastStrategy ||
      (before.lastStrategy === undefined && hasSelectedType && row.reading?.strategy === source.lastStrategy)) &&
    before.storage === source.storage && before.rawContainer === source.rawContainer &&
    before.itemBindingCount === source.itemBindingCount &&
    before.retainedItemCount === source.retainedItemCount &&
    Object.is(before.value, source.value) &&
    Object.is(before.object, source.object) &&
    Object.is(before.array, source.array);
}
