import type { FieldNodeRecord } from '../../../../../structures/record';
import { captureChainError } from '../captureChainError';
import { resolveFieldNodeChainRoot } from '../resolveFieldNodeChainRoot';

/**
 * Tell the form's state observer once that an interaction flag changed during the chain.
 * @param root - Root that owns the ending chain
 * @param passed - Receives every runtime the chain passes through, when the observer rebuilds the form
 * @returns The root that owns the chain afterwards; an observer failure is collected, not thrown
 */
export const notifyStateChange = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  passed: Set<Self['runtime']>,
): Self => {
  const runtime = root.runtime;
  runtime.hasStateChanged = false;
  try {
    runtime.onStateChange?.();
  } catch (error) {
    captureChainError(resolveFieldNodeChainRoot(root).runtime, error);
  }
  return resolveFieldNodeChainRoot(root, passed);
};
