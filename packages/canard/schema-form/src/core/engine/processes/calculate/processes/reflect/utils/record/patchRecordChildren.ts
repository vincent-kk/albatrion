import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import { captureFieldNodeChange } from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import type { ChildRefLayout } from '../../../../structures/contract/utils/readings/childRefEdits';
import type { RecordBinding } from '../../../../structures/binding/types/recordBinding';
import { FIELD_RECORD_CHILDREN } from '../../constants/fieldRecordProperty';
import { copyChildLookup } from './patchRecordChildren/copyChildLookup';
import { findChildInsertion } from './patchRecordChildren/findChildInsertion';
import { writeChildLookup } from './patchRecordChildren/writeChildLookup';
import { updateLookupOrder } from './patchRecordChildren/updateLookupOrder';
import { recordChildOrders } from './publishRecordChildren/recordChildOrders';
import { settleChildBaseline } from './publishRecordChildren/settleChildBaseline';

/**
 * Update the parent record at the places whose lifetimes changed.
 * @param node - Parent with the prior child list and name lookup.
 * @param layout - Changed places and their ranks in the parent's layout.
 * @param binding - Current records by lifetime reference.
 * @param delivery - Current operation publication.
 * @param retired - This operation's detached records.
 */
export function patchRecordChildren<Self extends FieldNodeRecord<Self>>(
  node: Self, layout: ChildRefLayout, binding: RecordBinding<Self>, delivery: Publication<Self>, retired: readonly Self[],
): void {
  const previous = node.children!;
  const previousOrder = recordChildOrders.get(node)!;
  const children = [...previousOrder];
  const lookup = copyChildLookup(node, previousOrder);
  const edits = layout.edits;
  for (const { key, before, after } of edits) {
    if (before === undefined) continue;
    const position = lookup.positions.get(key)!;
    const at = children.indexOf(lookup.values[position]!);
    if (after === undefined) {
      lookup.values[position] = undefined;
      lookup.keys.splice(at, 1);
      children.splice(at, 1);
    } else children[at] = lookup.values[position] = binding.records.get(after)!;
  }
  for (const edit of edits) {
    if (edit.before !== undefined) continue;
    const at = findChildInsertion(children, edit, layout, binding, node.behavior.type === NODE_TYPE_VIRTUAL);
    const child = binding.records.get(edit.after!)!;
    writeChildLookup(lookup, edit.key, child);
    lookup.keys.splice(at, 0, edit.key);
    children.splice(at, 0, child);
  }
  updateLookupOrder(node, lookup);
  recordChildOrders.set(node, children);
  node.children = captureFieldNodeChange(node, FIELD_RECORD_CHILDREN, [...children]);
  settleChildBaseline(node, retired, previous);
  delivery.changedNodes.add(node);
}
