import type { FieldNodeRecord } from '../../../record';
import { settleFieldNodeSubtreeReset } from '../../../settle';
import { WriteOption } from '../../../types/value';
import { captureChainError } from '../chain/captureChainError';
import { enterFieldNodeChain } from '../chain/enterFieldNodeChain';
import { exitFieldNodeChain } from '../chain/exitFieldNodeChain';
import { resolveHeldWriteNode } from '../report/resolveHeldWriteNode';

/**
 * Reload the current subtree at this call in the surrounding delivery chain.
 * @param node - Scope whose retained load source is restored
 * @param option - Automatic-write selection for this load
 * @returns Nothing; the outer entry delivers its committed bits
 */
export const dispatchResetSubtree = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  option: WriteOption = WriteOption.Overwrite,
): void => {
  if (node.rootNode.runtime.refuseSettlementCallbackWrite?.(node.path)) return;
  const current = resolveHeldWriteNode(node);
  if (!current) return;
  if (!enterFieldNodeChain(current)) return;
  const runtime = current.rootNode.runtime;
  (runtime.validationTargets ??= new Set()).add(current);
  try {
    settleFieldNodeSubtreeReset(current, option);
  } catch (error) {
    captureChainError(runtime, error);
  } finally {
    exitFieldNodeChain(current);
  }
};
