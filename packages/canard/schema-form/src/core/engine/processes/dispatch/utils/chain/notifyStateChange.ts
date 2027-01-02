import type { FieldNodeRecord } from '../../../../structures/record';
import { callObserver } from './utils/callObserver';

/**
 * Tell the form's state observer, if it has one, that an interaction flag changed since it was last told.
 * @param root - Root that owns the current chain
 * @param passed - Receives every runtime the chain passes through, when the observer rebuilds the form
 * @returns The root that owns the chain afterwards; failures are collected, not thrown (`callObserver`)
 */
export const notifyStateChange = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  passed: Set<Self['runtime']>,
): Self => {
  const runtime = root.runtime;
  runtime.hasStateChanged = false;
  if (!runtime.onStateChange) return root;
  return callObserver(root, passed, 'onStateChange', () =>
    runtime.onStateChange?.(),
  );
};
