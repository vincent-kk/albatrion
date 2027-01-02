import { FieldNodeEventType, queueNonSettleEvent } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../../validate';
import { closeNonSettleEntry } from '../chain/closeNonSettleEntry';
import { enterNonSettleEntry } from '../chain/enterNonSettleEntry';
import { propagateExternalErrorsToRoot } from './utils/propagateExternalErrorsToRoot';
import { publishRootExternalErrors } from './utils/publishRootExternalErrors';
import { settleExternalContributions } from './utils/settleExternalContributions';

/** Annotates the lazily created `nodeErrors`; an argument-less `new Map()` would be `Map<any, any>`. */
type NodeErrors = Map<unknown, readonly { dataPath: string }[]>;

/**
 * Replace a live node's external issues without changing its source.
 * @param node - Occurrence receiving external validation issues
 * @param errors - Ordered issues retained by reference in the tree runtime
 * @returns Nothing; delivery is synchronous outside a public write
 */
export const dispatchSetExternalErrors = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  errors: readonly ValidationIssue[],
): void => {
  if (!enterNonSettleEntry(node)) return;
  const runtime = node.rootNode.runtime;
  if (node === node.rootNode) settleExternalContributions(node);
  const previous = runtime.nodeErrors?.get(node);
  if (previous === errors) return;
  const nodeErrors: NodeErrors = (runtime.nodeErrors ??= new Map());
  nodeErrors.set(node, errors);
  if (node === node.rootNode) publishRootExternalErrors(node);
  else propagateExternalErrorsToRoot(node, previous);
  queueNonSettleEvent(node, FieldNodeEventType.UpdateError, errors);
  closeNonSettleEntry(node);
};
