import { FieldNodeEventType } from '../../../../record';
import type { FieldNodeRecord, Publication } from '../../../../record';
import { isInPublishedLoad } from '../delivery/isInPublishedLoad';

/**
 * Ask one record's input to refresh: it lies in a load scope of the edge, or the edge named its path a refresh target.
 * @param node - Live record compared at the outer edge
 * @param context - Edge facts holding its load scopes
 * @param mark - Records the request without a payload
 */
export function queueRefreshRequest<Self extends FieldNodeRecord<Self>>(
  node: Self,
  context: Publication<Self>,
  mark: (node: Self, bit: FieldNodeEventType) => void,
): void {
  if (
    isInPublishedLoad(context, node.path) ||
    context.root.runtime.refreshTargets?.has(node.path)
  )
    mark(node, FieldNodeEventType.RequestRefresh);
}
