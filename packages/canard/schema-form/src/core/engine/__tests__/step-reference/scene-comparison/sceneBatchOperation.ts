import { OutsideReferenceError } from '../OutsideReferenceError';
import type { Operation } from '../types';

/**
 * Represent the scene's batch using whole writes or a standalone structural edit.
 * @param pending - Steps between batch entry and close.
 * @returns One reference operation to settle after the queued steps.
 */
export function sceneBatchOperation(pending: readonly Operation[]): Operation {
  const [only] = pending;
  if (
    pending.length === 1 &&
    'kind' in only &&
    (only.kind === 'push' ||
      only.kind === 'remove' ||
      only.kind === 'context' ||
      only.kind === 'reset')
  )
    return only;
  const writes = pending.map((operation) => {
    if ('kind' in operation)
      throw new OutsideReferenceError('batch step: ' + operation.kind);
    return operation;
  });
  return { kind: 'batch', writes };
}
