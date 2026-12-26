import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeSubtreeReset } from '../../../calculate';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { refuseDetachedWrite } from '../report/refuseDetachedWrite';

/**
 * Reload the current subtree at this call in the surrounding delivery chain.
 * @param node - Scope whose retained load source is restored
 * @returns Nothing; the outer entry delivers its committed bits
 */
export const dispatchResetSubtree = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path)) return;
  if (refuseDetachedWrite(node)) return;
  if (!enterFieldNodeChain(node)) return;
  const runtime = node.rootNode.runtime;
  (runtime.validationTargets ??= new Set()).add(node);
  try {
    settleFieldNodeSubtreeReset(node);
  } catch (error) {
    captureChainError(runtime, error);
  } finally {
    exitFieldNodeChain(node);
  }
};
