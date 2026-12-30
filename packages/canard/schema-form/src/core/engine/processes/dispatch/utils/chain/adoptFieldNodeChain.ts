import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../structures/record';
import { assertFieldNodeWritable, disposeFieldNodeTree } from '../../../calculate';
import { rebuildRootExternalErrors } from '../entry/utils/rebuildRootExternalErrors';
import { adoptPendingWarnings } from './adoptFieldNodeChain/adoptPendingWarnings';
import { reportRebuiltReferences } from './adoptFieldNodeChain/reportRebuiltReferences';
import { retireChainState } from './adoptFieldNodeChain/retireChainState';
import { transferChainState } from './adoptFieldNodeChain/transferChainState';
import { captureChainError } from './captureChainError';
import { abortFieldNodeChain } from './chainAbort';
import { restoreAdoptedExternalErrors } from './restoreAdoptedExternalErrors';

/**
 * Transfer an open entry to a rebuilt root before its outer call completes.
 * @param previousRoot - Root being retired by the binding
 * @param nextRoot - Replacement with the same authored form lifetime
 * @returns Nothing; the replacement runtime owns pending chain state
 * @throws SchemaFormError with FormErrorCode.DisposedNodeWrite when either root is already retired,
 *   since adopting back into a retired root would make the adoption links a cycle
 */
export const adoptFieldNodeChain = <Self extends FieldNodeRecord<Self>>(
  previousRoot: Self,
  nextRoot: Self,
): void => {
  assertFieldNodeWritable(previousRoot);
  assertFieldNodeWritable(nextRoot);
  let aggregationFailure: { error: unknown } | undefined;
  try {
    const { runtime } = previousRoot;
    // The open batch that would release what left in it is not handed over, and errors are handed over by path.
    for (const node of runtime.pendingPublication?.exitedNodes ?? EMPTY_ARRAY)
      (runtime.pendingExternalErrorNodes ??= new Set()).add(node);
    rebuildRootExternalErrors(previousRoot);
  } catch (error) {
    aggregationFailure = { error };
  }
  const previous = previousRoot.runtime;
  const next = nextRoot.runtime;
  transferChainState(previousRoot, nextRoot);
  try {
    if (aggregationFailure) captureChainError(next, aggregationFailure.error);
    try {
      restoreAdoptedExternalErrors(nextRoot);
    } catch (error) {
      captureChainError(next, error);
    }
    adoptPendingWarnings(previous, next);
    reportRebuiltReferences(previous, next);
    next.rebuiltReferenceSchemaPaths = undefined;
  } catch (error) {
    throw abortFieldNodeChain(next, error).error;
  } finally {
    retireChainState(previous, nextRoot);
    disposeFieldNodeTree(previousRoot);
  }
};
