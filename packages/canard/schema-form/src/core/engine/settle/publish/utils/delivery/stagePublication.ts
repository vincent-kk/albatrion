import type { FieldNodeRecord, Publication } from '../../../../record';
import type { InputScreenMember } from '../../types/inputScreen';
import { inputScreenMembers } from './inputScreenMembers';
import { publishOperationDiagnostics } from './publishOperationDiagnostics';
import { queuePublishedDelivery } from './queuePublishedDelivery';

/**
 * Collect a member's changes while node records retain the first captured values.
 * @param member - Completed publication to deliver or merge into the open batch.
 * @param screen - Write scopes and readings this member contributes to the screen decision.
 */
export function stagePublication<Self extends FieldNodeRecord<Self>>(
  member: Publication<Self>,
  screen?: InputScreenMember,
): void {
  const runtime = member.root.runtime;
  const edge = runtime.pendingPublication;
  if (screen) {
    const delivery = runtime.batchDepth && edge ? edge : member;
    const members = inputScreenMembers.get(delivery);
    if (members) members.push(screen);
    else inputScreenMembers.set(delivery, [screen]);
  }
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
