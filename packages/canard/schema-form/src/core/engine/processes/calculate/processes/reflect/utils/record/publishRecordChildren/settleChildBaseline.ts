import type { FieldNodeRecord } from '../../../../../../../structures/record';

/**
 * Give delivery a conclusive unequal baseline once a previous child lifetime has ended. A detached child cannot
 * be present in any later member of the same batch. The delivery comparison reads the baseline only for equality.
 * @param node - A branch whose new layout is already installed.
 * @param retired - Exact detached candidates when the previous layout changed through tracked lifetimes.
 * @param children - The child list before this edit, containing the parents' removed records.
 */
export function settleChildBaseline<Self extends FieldNodeRecord<Self>>(node: Self, retired?: readonly Self[], children?: readonly Self[]): void {
  const previous = node.__deliveryPreviousChildren__;
  if (!previous || node.children === null) return;
  for (const child of retired ?? previous) {
    if (retired ? !(previous === children ? child.__parent__ === node : previous.includes(child)) : !child.isDetached) continue;
    node.__deliveryPreviousChildren__ = null;
    return;
  }
}
