import type { FieldNodeRecord } from '../../../../../structures/record';
import {
  prepareFieldNodeValidation,
  scheduleFieldNodeRevealDrop,
  settleFieldNodeValidation,
} from '../../../../validate';
import { requestFieldNodeValidationWave } from '../requestFieldNodeValidationWave';

/**
 * Request the automatic validation an ending chain owes, or release the hold it placed on entry, and close the chain's
 * validation state.
 * @param root - Root that owns the ending chain
 * @param changed - Whether the chain changed the form's output
 * @returns Nothing; a changed output requests the whole form before the scopes loads and resets asked for
 */
export const requestChainValidation = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  changed: boolean,
): void => {
  const runtime = root.runtime;
  const requests = runtime.validationTargets;
  if (prepareFieldNodeValidation(root, changed)) {
    if (changed && !requests?.has(root)) requestFieldNodeValidationWave(root);
    for (const target of requests ?? [])
      requestFieldNodeValidationWave(target);
  } else if (runtime.validationPendingEntryStamp !== undefined) {
    settleFieldNodeValidation(root, runtime.validationPendingEntryStamp);
  }
  scheduleFieldNodeRevealDrop(root);
  runtime.validationPendingEntryStamp = undefined;
  runtime.validationTargets = undefined;
  runtime.shouldDeferLoadValidation = undefined;
};
