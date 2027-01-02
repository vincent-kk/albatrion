import { FieldNodeEventType } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Decide the children event of one record: its child records or their positions differ between the edge's endpoints.
 * @param node - Live record already delivered once
 * @param mark - Records the event without a payload
 */
export function queueChildrenEvent<Self extends FieldNodeRecord<Self>>(
  node: Self,
  mark: (node: Self, bit: FieldNodeEventType) => void,
): void {
  if (
    node.__deliveryChanges__ & FieldNodeEventType.UpdateChildren &&
    !sameChildren(node.__deliveryPreviousChildren__, node.children)
  )
    mark(node, FieldNodeEventType.UpdateChildren);
}

/** Tell whether the same records remain in the same positions. */
function sameChildren<Self>(
  before: readonly Self[] | null | undefined,
  after: readonly Self[] | null | undefined,
): boolean {
  return (
    before === after ||
    (!!before &&
      !!after &&
      before.length === after.length &&
      before.every((node, index) => node === after[index]))
  );
}
