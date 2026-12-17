import {
  FIELD_RECORD_RUNTIME,
} from '@/schema-form/core/engine/foundations/constants/fieldRecordProperty';

import {
  VALIDATION_DESTINATION_UNBOUND,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import { FieldNodeEventType, queueNonSettleEvent } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../../validation';
import { publishRootExternalErrors } from './publishRootExternalErrors';
import { resolveExternalErrorDestination } from './resolveExternalErrorDestination';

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
    if (isPendingNode<Self>(candidate, runtime)) nodes.push(candidate);
  if (!nodes.length) return;
  const contributions: ExternalContributions =
    (runtime.externalContributions ??= new Map());
  const placed = new Set<ValidationIssue>();
  const retired = new Set<ValidationIssue>();
  const changedNodes = new Set<Self>();
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    const previous = contributions.get(node);
    if (previous)
      for (let at = 0; at < previous.length; at++) retired.add(previous[at]);
    if (node.isDetached) {
      contributions.delete(node);
      continue;
    }
    changedNodes.add(node);
    const list = runtime.nodeErrors?.get(node);
    if (list) for (let at = 0; at < list.length; at++) placed.add(list[at]);
  }
  const resolved = new Map<string, Self | null>();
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

  /**
   * Check the own-error destination once per distinct root-list path.
   * @param path - Original data path kept by the root list.
   * @returns Whether a changed node owns the error at that path.
   */
  function belongsToChangedNode(path: string): boolean {
    let node = resolved.get(path);
    if (node === undefined) {
      const destination = resolveExternalErrorDestination(root, path);
      node =
        destination && destination.kind !== VALIDATION_DESTINATION_UNBOUND ? destination.node : null;
      resolved.set(path, node);
    }
    return node !== null && changedNodes.has(node);
  }
};

/**
 * Accept only records of this tree from the pending set.
 * @param candidate - Key held by the pending set
 * @param runtime - Runtime that owns the pending set
 * @returns Whether the key is a node of this tree; a detached one only retires its contribution
 */
const isPendingNode = <Self extends FieldNodeRecord<Self>>(
  candidate: unknown,
  runtime: Self['runtime'],
): candidate is Self =>
  candidate !== null &&
  typeof candidate === 'object' &&
  Reflect.get(candidate, FIELD_RECORD_RUNTIME) === runtime;
