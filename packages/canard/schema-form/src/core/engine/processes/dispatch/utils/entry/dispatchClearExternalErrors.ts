import { FieldNodeEventType, queueNonSettleEvent } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import type { ValidationIssue } from '../../../validate';
import { closeNonSettleEntry } from '../chain/closeNonSettleEntry';
import { enterNonSettleEntry } from '../chain/enterNonSettleEntry';
import { propagateExternalErrorsToRoot } from './utils/propagateExternalErrorsToRoot';
import { publishRootExternalErrors } from './utils/publishRootExternalErrors';
import { settleExternalContributions } from './utils/settleExternalContributions';

/** Shared empty payload for a cleared node; the root list is rebuilt without what the node held. */
const NO_ISSUES: readonly ValidationIssue[] = [];

/**
 * Remove a live node's external issues without touching its source.
 * @param node - Occurrence whose external errors are removed
 * @returns Nothing; delivery is synchronous outside a public write
 */
export const dispatchClearExternalErrors = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  if (!enterNonSettleEntry(node)) return;
  const runtime = node.rootNode.runtime;
  if (node === node.rootNode) settleExternalContributions(node);
  const previous = runtime.nodeErrors?.get(node);
  if (!runtime.nodeErrors?.delete(node)) return;
  if (node === node.rootNode) publishRootExternalErrors(node);
  else propagateExternalErrorsToRoot(node, previous);
  queueNonSettleEvent(node, FieldNodeEventType.UpdateError, NO_ISSUES);
  closeNonSettleEntry(node);
};
