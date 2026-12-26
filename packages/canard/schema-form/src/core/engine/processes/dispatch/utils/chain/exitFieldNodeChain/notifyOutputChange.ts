import type { FieldNodeRecord } from '../../../../../structures/record';
import { callObserver } from '../utils/callObserver';

/**
 * Hand the form's new output to its change observer, if it has one.
 * @param root - Root that owns the ending chain
 * @param passed - Receives every runtime the chain passes through, when the observer rebuilds the form
 * @returns The root that owns the chain afterwards; failures are collected, not thrown (`callObserver`)
 */
export const notifyOutputChange = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  passed: Set<Self['runtime']>,
): Self => {
  const runtime = root.runtime;
  if (!runtime.onChange) return root;
  return callObserver(root, passed, 'onChange', () =>
    runtime.onChange?.(root.__outputValue__),
  );
};
