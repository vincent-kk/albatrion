import type { Fn } from '@aileron/declare';

import { FORM_ERROR_ORIGIN_WRITE } from '@/schema-form/constants/formError';

import type { FieldNodeRecord } from '../../../../structures/record';
import { publishSettlementEvents } from '../../../calculate';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFailedFieldNodeChain } from '../chain/exitFailedFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveFieldNodeChainRoot } from '../chain/resolveFieldNodeChainRoot';

/**
 * Group synchronous caller writes into one outer delivery boundary.
 * Members settle immediately and the outer entry delivers the resulting edge.
 * @param node - Any occurrence in the tree being batched
 * @param callback - Synchronous calls to execute, including nested batches
 * @param origin - Internal load binding override; public batches use write
 * @returns Nothing; a thrown callback is rethrown after completed members are delivered
 */
export const dispatchBatch = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  callback: Fn,
  origin: 'load' | 'write' = FORM_ERROR_ORIGIN_WRITE,
): void => {
  if (!enterFieldNodeChain(node, origin)) return;
  const runtime = node.rootNode.runtime;
  runtime.batchDepth = (runtime.batchDepth ?? 0) + 1;
  try {
    callback();
  } catch (error) {
    const activeRuntime = resolveFieldNodeChainRoot(node.rootNode).runtime;
    if ((activeRuntime.batchDepth ?? 0) > 1) throw error;
    captureChainError(activeRuntime, error);
  } finally {
    const activeRoot = resolveFieldNodeChainRoot(node.rootNode);
    const activeRuntime = activeRoot.runtime;
    activeRuntime.batchDepth = (activeRuntime.batchDepth ?? 1) - 1;
    try {
      if (!activeRuntime.batchDepth) publishSettlementEvents(activeRoot);
    } catch (error) {
      exitFailedFieldNodeChain(node, error);
    }
    exitFieldNodeChain(node);
  }
};
