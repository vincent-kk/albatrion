import type { FieldNodeRecord } from '../../../../structures/record';
import { settleFieldNodeValidation } from '../../../validate';
import { FEEDBACK_LIMIT } from '../../constants/feedbackLimit';
import { rebuildRootExternalErrors } from '../entry/utils/rebuildRootExternalErrors';
import { finishQueuedErrors } from '../report/finishQueuedErrors';
import { captureChainError } from './captureChainError';
import { readChainAbort, restoreChainReporters } from './chainAbort';
import { deliverWave } from './deliverWave';
import { discardFieldNodeChainWork } from './discardFieldNodeChainWork';
import { flushFieldNodeSettings } from './flushFieldNodeSettings';
import { discardExhaustedWave } from './flushQueuedEvents/discardExhaustedWave';
import { takeQueuedDeliveries } from './flushQueuedEvents/takeQueuedDeliveries';
import { notifyStateChange } from './notifyStateChange';
import { resolveFieldNodeChainRoot } from './resolveFieldNodeChainRoot';
import { runDeliveryWaves } from './runDeliveryWaves';
import { releaseObserverLimit } from './utils/releaseObserverLimit';

/**
 * Deliver merged non-settlement bits in waves after committed events; a non-root
 * external-error change made by a listener is folded into the root list before the
 * next wave and counts against the same feedback budget.
 * @param root - Live root owning the queued event table and observers
 * @param caller - Whether a synchronous caller receives standalone failures
 * @param origin - Operation owning a standalone wave and its enclosed writes
 * @returns Nothing; standalone failures are exposed after all deliveries
 */
export const flushQueuedEvents = <Self extends FieldNodeRecord<Self>>(
  root: Self,
  caller: boolean,
  origin: 'load' | 'write' | 'validate',
): void => {
  const entryRuntime = root.runtime;
  if (entryRuntime.isFlushingQueuedEvents) return;
  entryRuntime.isFlushingQueuedEvents = true;
  const standalone = !entryRuntime.entryDepth && !entryRuntime.chainErrors;
  const previousOrigin = entryRuntime.chainOrigin;
  const previousErrors = entryRuntime.chainErrors;
  const previousOccurrences = entryRuntime.chainOccurrences;
  let waves = 0;
  let budgetReported = false;
  if (standalone) {
    entryRuntime.chainOrigin = origin;
    entryRuntime.chainErrors = [];
    entryRuntime.chainOccurrences = [];
  }
  const owners = new Set([entryRuntime]);
  let active = root;
  let runtime = entryRuntime;
  let interrupted: ReturnType<typeof readChainAbort>;
  try {
    for (;;) {
      active = resolveFieldNodeChainRoot(active, owners);
      runtime = active.runtime;
      runtime.isFlushingQueuedEvents = true;
      if (
        !runtime.pendingExternalErrorNodes?.size &&
        !runtime.queuedNonSettleEvents?.size &&
        !runtime.deliveries?.size &&
        !(!runtime.entryDepth && runtime.hasStateChanged)
      )
        break;
      if (runtime.pendingExternalErrorNodes?.size) {
        try {
          rebuildRootExternalErrors(active);
        } catch (error) {
          captureChainError(runtime, error);
        }
        continue;
      }
      if (runtime.deliveries?.size) {
        runDeliveryWaves(active);
        continue;
      }
      if (runtime.queuedNonSettleEvents?.size) {
        waves += 1;
        if (waves > FEEDBACK_LIMIT) {
          discardExhaustedWave<Self>(runtime, budgetReported);
          budgetReported = true;
          continue;
        }
        deliverWave(active, takeQueuedDeliveries<Self>(runtime));
        continue;
      }
      active = notifyStateChange(active, owners);
      // Past the limit a change the observer makes is kept but not told, as the events it queued are dropped.
      if (waves > FEEDBACK_LIMIT) active.runtime.hasStateChanged = false;
    }
    if (standalone) {
      const aborted = readChainAbort(runtime.chainErrors);
      if (aborted) throw aborted.error;
      finishQueuedErrors(
        runtime,
        runtime.chainErrors ?? [],
        runtime.chainOccurrences ?? [],
        caller,
        origin,
      );
    }
  } catch (error) {
    if (standalone) {
      active = resolveFieldNodeChainRoot(active, owners);
      runtime = active.runtime;
      interrupted = readChainAbort(runtime.chainErrors);
      if (interrupted) {
        discardFieldNodeChainWork(active);
        throw interrupted.error;
      }
    }
    throw error;
  } finally {
    if (standalone) releaseObserverLimit(owners);
    for (const owner of owners) {
      owner.isFlushingQueuedEvents = false;
      if (!standalone) continue;
      owner.chainOrigin = previousOrigin;
      owner.chainErrors = previousErrors;
      owner.chainOccurrences = previousOccurrences;
      if (owner !== entryRuntime) owner.chainRoot = undefined;
      if (!interrupted) flushFieldNodeSettings(owner);
    }
    if (interrupted) {
      try {
        settleFieldNodeValidation(active);
      } catch {
        // The original collaborator failure takes precedence over cleanup callbacks.
      } finally {
        try {
          for (const owner of owners)
            flushFieldNodeSettings(owner, interrupted);
        } finally {
          restoreChainReporters(interrupted);
        }
      }
    }
  }
};
