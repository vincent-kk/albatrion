import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';
import { publishOperationDiagnostics } from './publishOperationDiagnostics';
import { queuePublishedDelivery } from './queuePublishedDelivery';

/**
 * Collect a member's changes while node records retain the first captured values.
 * @param member - Completed publication to deliver or merge into the open batch.
 */
export function stagePublication<Self extends FieldNodeRecord<Self>>(
  member: Publication<Self>,
): void {
  const runtime = member.root.runtime;
  const edge = runtime.pendingPublication;
  if (!runtime.batchDepth) {
    publishOperationDiagnostics(member);
    queuePublishedDelivery(member);
    return;
  }
  if (!edge) {
    runtime.pendingPublication = member;
    return;
  }
  if (edge.cause === undefined && member.cause !== undefined) {
    edge.cause = member.cause;
    edge.exceededBudget = member.exceededBudget;
    edge.iterations = member.iterations;
  }
  if (member.previousStrategies) {
    const previous = (edge.previousStrategies ??= new Map());
    for (const [node, strategy] of member.previousStrategies)
      if (!previous.has(node)) previous.set(node, strategy);
  }
  if (!edge.reassignedNodes) edge.reassignedNodes = member.reassignedNodes;
  else
    for (const node of member.reassignedNodes ?? EMPTY_ARRAY)
      edge.reassignedNodes.add(node);
  for (const node of member.changedNodes) edge.changedNodes.add(node);
  if (member.resetNodes) {
    if (!edge.resetNodes) edge.resetNodes = member.resetNodes;
    else for (const node of member.resetNodes) edge.resetNodes.add(node);
  }
  for (const node of member.enteredNodes) edge.enteredNodes.add(node);
  for (const node of member.exitedNodes) edge.exitedNodes.add(node);
  for (const path of member.changedSource) edge.changedSource.add(path);
  for (const path of member.changedSource) edge.sourceKinds.delete(path);
  for (const [path, kind] of member.sourceKinds)
    edge.sourceKinds.set(path, kind);
  for (const scope of member.loadScopes) edge.loadScopes.add(scope);
  edge.pathChanges.push(...member.pathChanges);
}
