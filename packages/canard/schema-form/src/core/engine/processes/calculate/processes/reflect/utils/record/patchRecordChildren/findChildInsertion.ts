import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { ChildRefEdit, ChildRefLayout } from '../../../../../structures/contract/utils/readings/childRefEdits';
import type { RecordBinding } from '../../../../../structures/binding/types/recordBinding';

/** Names through 2³² − 2 precede other names in an ordinary object's own-key order. */
const MAX_ARRAY_LENGTH = 0xFFFFFFFF;

/**
 * Find an entering child's place among continuing records in the parent's public order.
 * @param children - Continuing or already inserted records.
 * @param edit - The entering child's name and layout position.
 * @param layout - Index of names in declaration order, or positions in an array.
 * @param binding - Current records' references and readings.
 * @param virtual - Whether the list keeps authored order for virtual members.
 * @returns The insertion index in the public child list.
 */
export function findChildInsertion<Self extends FieldNodeRecord<Self>>(
  children: readonly Self[], edit: ChildRefEdit, layout: ChildRefLayout, binding: RecordBinding<Self>, virtual: boolean,
): number {
  const numeric = Number(edit.key) >>> 0;
  const target = !virtual && numeric < MAX_ARRAY_LENGTH && String(numeric) === edit.key ? numeric : MAX_ARRAY_LENGTH + edit.position;
  let lo = 0, hi = children.length;
  while (lo < hi) {
    const middle = (lo + hi) >>> 1;
    const ref = binding.refs.get(children[middle])!;
    const segments = binding.readings.get(ref)!.segments;
    const key = String(segments[segments.length - 1]);
    const numeric = Number(key) >>> 0;
    const position = !virtual && numeric < MAX_ARRAY_LENGTH && String(numeric) === key
      ? numeric : MAX_ARRAY_LENGTH + layout.order[layout.slots[layout.ids[ref]]];
    if (position < target) lo = middle + 1;
    else hi = middle;
  }
  return lo;
}
