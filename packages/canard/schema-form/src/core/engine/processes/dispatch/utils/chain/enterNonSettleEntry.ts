import type { FieldNodeRecord } from '../../../../structures/record';
import { assertFieldNodeWritable } from '../../../calculate';
import { assertNotInDelivery } from '../report/assertNotInDelivery';
import { refuseListenerFeedback } from './refuseListenerFeedback';

/**
 * Admit a change that settles no value, before it touches its record; `closeNonSettleEntry` ends it.
 * @param node - Occurrence the entry was called on
 * @returns Whether the change may proceed; a detached node and exhausted listener feedback refuse it
 * @throws When the node's tree is retired or its error observer is running
 */
export const enterNonSettleEntry = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): boolean => {
  assertFieldNodeWritable(node);
  if (node.isDetached) return false;
  const runtime = node.rootNode.runtime;
  assertNotInDelivery(runtime);
  return !refuseListenerFeedback(runtime);
};
