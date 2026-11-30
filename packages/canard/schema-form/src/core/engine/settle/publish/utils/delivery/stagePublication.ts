import type { FieldNodeRecord, Publication } from '../../../../record';
import { queuePublishedDelivery } from './queuePublishedDelivery';

/**
 * Collect a member's changes while node records retain the first captured values.
 * @param member - Completed publication to deliver or merge into the open batch.
 */
export function stagePublication<Self extends FieldNodeRecord<Self>>(
  member: Publication<Self>,
): void {
  const runtime = member.root.runtime;
  if (!runtime.batchDepth) {
    queuePublishedDelivery(member);
    return;
  }
  const edge = runtime.pendingPublication;
  if (!edge) {
    runtime.pendingPublication = member;
    return;
  }
  for (const node of member.changedNodes) edge.changedNodes.add(node);
  for (const node of member.enteredNodes) edge.enteredNodes.add(node);
  for (const node of member.exitedNodes) edge.exitedNodes.add(node);
  for (const path of member.changedSource) edge.changedSource.add(path);
  for (const path of member.changedSource) {
    edge.sourceKinds.delete(path);
    edge.equalInputRecomputations.delete(path);
  }
  for (const [path, kind] of member.sourceKinds) edge.sourceKinds.set(path, kind);
  for (const path of member.equalInputRecomputations)
    edge.equalInputRecomputations.add(path);
  for (const scope of member.loadScopes) edge.loadScopes.add(scope);
  for (const path of member.refreshPaths) edge.refreshPaths.add(path);
  edge.pathChanges.push(...member.pathChanges);
}
