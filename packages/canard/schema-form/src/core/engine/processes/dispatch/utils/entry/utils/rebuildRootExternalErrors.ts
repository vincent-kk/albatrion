import { FieldNodeEventType, queueNonSettleEvent, isTreeRecord } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../../validate';
import { publishRootExternalErrors } from './publishRootExternalErrors';
import { collectContributionChanges } from './rebuildRootExternalErrors/collectContributionChanges';
import { createChangedOwnerCheck } from './rebuildRootExternalErrors/createChangedOwnerCheck';

/** Annotates the lazily created `externalContributions`; an argument-less `new Map()` would be `Map<any, any>`. */
type ExternalContributions = Map<unknown, readonly { dataPath: string }[]>;
/** Annotates the lazily created `nodeErrors`; an argument-less `new Map()` would be `Map<any, any>`. */
type NodeErrors = Map<unknown, readonly { dataPath: string }[]>;

/** Shared empty list for a node whose external entry was removed. */
const NO_ISSUES: readonly ValidationIssue[] = [];

/**
 * Rebuild the root's external list once from every non-root node changed since the last rebuild.
 * An entry leaves the root list when the
 * node contributed that reference before or when its dataPath routes to the node's own errors; an
 * entry of the node's current list already present by reference keeps its place and the rest
 * are appended in first-change order. A node detached since its change only retires what it
 * contributed. When nothing changes no event is queued, so a form-level apply that placed the
 * same references at the root costs one pass. An empty result removes the root entry.
 * @param root - Live form root owning the aggregate external list and the pending set
 * @returns Nothing; a changed root list queues UpdateError and UpdateGlobalError on the root
 */
export const rebuildRootExternalErrors = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): void => {
  const runtime = root.runtime;
  const pending = runtime.pendingExternalErrorNodes;
  if (!pending?.size) return;
  runtime.pendingExternalErrorNodes = undefined;
  const nodes: Self[] = [];
  for (const candidate of pending)
    if (isTreeRecord<Self>(candidate, runtime)) nodes.push(candidate);
  if (!nodes.length) return;
  const contributions: ExternalContributions =
    (runtime.externalContributions ??= new Map());
  const { placed, retired, changedNodes } = collectContributionChanges(
    runtime,
    nodes,
    contributions,
  );
  const belongsToChangedNode = createChangedOwnerCheck(root, changedNodes);
  const current = runtime.nodeErrors?.get(root) ?? NO_ISSUES;
  const present = new Set<ValidationIssue>();
  const next: ValidationIssue[] = [];
  let changed = false;
  for (let index = 0; index < current.length; index++) {
    const issue = current[index];
    if (placed.has(issue)) {
      present.add(issue);
      next.push(issue);
    } else if (retired.has(issue) || belongsToChangedNode(issue.dataPath))
      changed = true;
    else next.push(issue);
  }
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    if (node.isDetached) continue;
    const list = runtime.nodeErrors?.get(node);
    if (list) {
      for (let at = 0; at < list.length; at++)
        if (!present.has(list[at])) {
          next.push(list[at]);
          changed = true;
        }
      contributions.set(node, list);
    } else contributions.delete(node);
  }
  if (!changed) return;
  if (next.length) {
    const errors: NodeErrors = (runtime.nodeErrors ??= new Map());
    errors.set(root, next);
  } else runtime.nodeErrors?.delete(root);
  publishRootExternalErrors(root);
  queueNonSettleEvent(root, FieldNodeEventType.UpdateError, next);
};
