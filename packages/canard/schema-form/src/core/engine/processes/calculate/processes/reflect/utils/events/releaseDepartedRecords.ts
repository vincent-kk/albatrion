import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';

import { clearFieldNodeChanges } from '../../../../../../structures/record';
import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';

/**
 * Drop every pending event, watch entry and error entry of the records that left at the edge, with their subtrees.
 * A departed record receives no further event; the rebuild of the root's external list takes the errors it held out.
 * @param context - Edge facts holding the departed records
 */
export function releaseDepartedRecords<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): void {
  const runtime = context.root.runtime;
  const departing: Self[] = [...context.exitedNodes];
  const seen = new Set<Self>();
  while (departing.length) {
    const node = departing.pop();
    if (!node || !node.isDetached || seen.has(node)) continue;
    seen.add(node);
    clearFieldNodeChanges(node);
    node.__deliveryWatchValues__ = undefined;
    node.__pendingDelivery__ = undefined;
    node.__pendingRevisionMask__ = BIT_MASK_NONE;
    node.__pendingNonSettleDelivery__ = undefined;
    runtime.listeners?.delete(node);
    runtime.deliveryWatchIndex?.remove(node);
    runtime.deliveries?.delete(node);
    runtime.revisionNodes?.delete(node);
    runtime.queuedNonSettleEvents?.delete(node);
    runtime.validationErrors?.delete(node);
    runtime.formExternalErrorGroups?.delete(node);
    if (
      runtime.nodeErrors?.has(node) ||
      runtime.externalContributions?.has(node) ||
      runtime.unboundExternalErrors?.has(node)
    )
      (runtime.pendingExternalErrorNodes ??= new Set()).add(node);
    runtime.combinedErrors?.delete(node);
    runtime.validationChangedNodes?.delete(node);
    runtime.unboundValidationErrors?.delete(node);
    runtime.combinedUnboundErrors?.delete(node);
    runtime.unboundValidationChangedNodes?.delete(node);
    runtime.validationTargets?.delete(node);
    runtime.validationPendingTargets?.delete(node);
    for (const child of node.children ?? []) departing.push(child);
  }
}
