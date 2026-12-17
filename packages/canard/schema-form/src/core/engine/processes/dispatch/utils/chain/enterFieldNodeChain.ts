import { FORM_ERROR_ORIGIN_WRITE } from '@/schema-form/constants/formError';

import { advanceFieldNodeRevealSequence } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import { assertFieldNodeWritable } from '../../../calculate';
import { assertNotInDelivery } from '../report/assertNotInDelivery';
import { refuseInactiveResolverWrite } from '../report/refuseInactiveResolverWrite';
import { openVisitBatch } from './openVisitBatch';
import { refuseListenerFeedback } from './refuseListenerFeedback';
import { startFieldNodeChain } from './startFieldNodeChain';

/**
 * Enter one public write on the tree shared by a record.
 * Inside a `visitSubtree` walk with no batch open, the first write also opens
 * a batch that the walk closes, so later writes share the delivery boundary.
 * @param node - Target whose live root owns the chain
 * @param origin - Entry operation; an enclosed chain retains its existing origin
 * @returns Whether the write entered; refused feedback leaves depth unchanged
 */
export const enterFieldNodeChain = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  origin: 'load' | 'write' = FORM_ERROR_ORIGIN_WRITE,
): boolean => {
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path))
    return false;
  if (refuseInactiveResolverWrite(node, origin)) return false;
  assertFieldNodeWritable(node);
  const runtime = node.rootNode.runtime;
  assertNotInDelivery(runtime);
  advanceFieldNodeRevealSequence(node);
  if (!runtime.entryDepth) startFieldNodeChain(node.rootNode, origin);
  if (refuseListenerFeedback(runtime)) return false;
  if (runtime.visitDepth && !runtime.batchDepth) openVisitBatch(node);
  runtime.entryDepth = (runtime.entryDepth ?? 0) + 1;
  return true;
};
