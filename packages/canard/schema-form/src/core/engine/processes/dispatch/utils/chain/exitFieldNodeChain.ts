import { FORM_ERROR_ORIGIN_WRITE } from '@/schema-form/constants/formError';
import {
  CHAIN_OCCURRENCE_RECORD,
} from '@/schema-form/core/engine/foundations/constants/chain';

import type { PendingFormErrorRecord } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { publishSettlementEvents, sameModelValue } from '../../../calculate';
import {
  settleFieldNodeValidation,
} from '../../../validate';
import { rebuildRootExternalErrors } from '../entry/utils/rebuildRootExternalErrors';
import { captureChainError } from './captureChainError';
import {
  abortFieldNodeChain,
  readChainAbort,
  restoreChainReporters,
} from './chainAbort';
import { discardFieldNodeChainWork } from './discardFieldNodeChainWork';
import { deliverChainOutcome } from './exitFieldNodeChain/deliverChainOutcome';
import { notifyOutputChange } from './exitFieldNodeChain/notifyOutputChange';
import { requestChainValidation } from './exitFieldNodeChain/requestChainValidation';
import { takeUndeliveredWarnings } from './exitFieldNodeChain/takeUndeliveredWarnings';
import { flushFieldNodeSettings } from './flushFieldNodeSettings';
import { flushQueuedEvents } from './flushQueuedEvents';
import { notifyStateChange } from './notifyStateChange';
import { resolveFieldNodeChainRoot } from './resolveFieldNodeChainRoot';
import { runDeliveryWaves } from './runDeliveryWaves';
import { releaseObserverLimit } from './utils/releaseObserverLimit';

/**
 * Exit one public write and finish the outermost chain in contract order.
 * @param node - Record whose runtime owns this active stack
 * @returns Nothing; the chain may throw its single failure or aggregate
 */
export const exitFieldNodeChain = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): void => {
  const passed = new Set<Self['runtime']>();
  const activeRoot = resolveFieldNodeChainRoot(node.rootNode, passed);
  let runtime = activeRoot.runtime;
  if ((runtime.entryDepth ?? 0) > 1) {
    runtime.entryDepth = (runtime.entryDepth ?? 0) - 1;
    return;
  }
  let root = runtime.chainRoot ?? activeRoot;
  let errors: unknown[];
  let occurrences: NonNullable<Self['runtime']['chainOccurrences']>;
  let enclosing: Self['runtime']['enclosingChain'];
  const pending: PendingFormErrorRecord[] = [];
  let interrupted: ReturnType<typeof readChainAbort>;
  try {
    const aborted = readChainAbort(runtime.chainErrors);
    if (aborted) throw aborted.error;
    try {
      rebuildRootExternalErrors(root);
    } catch (error) {
      captureChainError(runtime, error);
    }
    publishSettlementEvents(root);
    runtime.inputEmissions = undefined;
    runDeliveryWaves(root);
    flushQueuedEvents(
      resolveFieldNodeChainRoot(root, passed),
      true,
      runtime.chainOrigin ?? FORM_ERROR_ORIGIN_WRITE,
    );
    root = resolveFieldNodeChainRoot(root, passed);
    runtime = root.runtime;
    occurrences = runtime.chainOccurrences ?? [];
    pending.push(...takeUndeliveredWarnings(runtime, occurrences));
    const changed = !sameModelValue(
      runtime.chainInitialOutputValue,
      root.__outputValue__,
    );
    requestChainValidation(root, changed);
    runtime.entryDepth = 0;
    errors = runtime.chainErrors ?? [];
    if (runtime.hasStateChanged) {
      root = notifyStateChange(root, passed);
      runtime = root.runtime;
      runtime.chainErrors = errors;
      runtime.chainOccurrences = occurrences;
    }
    if (changed) {
      root = notifyOutputChange(root, passed);
      runtime = root.runtime;
    }
    const postCallbackAbort = readChainAbort(errors);
    if (postCallbackAbort) throw postCallbackAbort.error;
  } catch (error) {
    root = resolveFieldNodeChainRoot(root, passed);
    runtime = root.runtime;
    interrupted = abortFieldNodeChain(runtime, error);
    discardFieldNodeChainWork(root);
    runtime.entryDepth = 0;
    if (!runtime.enclosingChain) runtime.chainOrigin = undefined;
    throw interrupted.error;
  } finally {
    enclosing = runtime.enclosingChain;
    runtime.enclosingChain = enclosing?.outer;
    runtime.chainErrors = enclosing?.errors;
    runtime.chainRoot = undefined;
    runtime.feedbackBudget = 0;
    runtime.feedbackBlockedListeners = undefined;
    runtime.isFeedbackLimitReported = false;
    runtime.chainOccurrences = enclosing?.occurrences;
    if (!enclosing) releaseObserverLimit(passed.add(runtime));
    // Adoptions during this chain left every runtime it passed through pointing at the
    // chain's shared error list; return them to the enclosing state as well.
    for (const stale of passed) {
      if (stale === runtime) continue;
      stale.chainErrors = runtime.chainErrors;
      stale.chainRoot = undefined;
      stale.chainOrigin = undefined;
    }
    if (interrupted && !enclosing) {
      try {
        settleFieldNodeValidation(root);
      } catch {
        // Cleanup callbacks cannot replace the collaborator failure already propagating.
      } finally {
        try {
          flushFieldNodeSettings(runtime);
        } catch {
          // The first collaborator failure remains the caller's exception.
        } finally {
          restoreChainReporters(interrupted);
        }
      }
    }
  }
  if (enclosing) {
    enclosing.errors.push(...errors);
    for (const record of pending)
      enclosing.occurrences.push({ kind: CHAIN_OCCURRENCE_RECORD, record });
    enclosing.occurrences.push(...occurrences);
    return;
  }
  deliverChainOutcome(runtime, errors, occurrences, pending);
};
