import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../structures/record';
import { ValidationMode } from '../../../../foundations/types/state';
import { createValidationCadence } from '../validationScheduling';
import type { ValidationIssue } from '../../types/issue';
import { runPendingValidation } from './requestFieldNodeValidation/runPendingValidation';

/**
 * Coalesce write-triggered checks and deliver only the newest commit's verdict.
 * @param node - Root or subtree scope requested by the dispatch chain.
 * @param deliver - Dispatcher callback that emits the latest result as its own wave.
 * @returns Nothing; validation runs in the next frame-backed slot after settlement.
 */
export const requestFieldNodeValidation = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  deliver: Fn<[issues: readonly ValidationIssue[], commit: number]>,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
  if (
    runtime.validationMode === ValidationMode.None ||
    runtime.isValidationUnavailable
  )
    return;
  runtime.isValidationPending = true;
  const active = runtime.activeValidationRun;
  if (active && active.stamp === runtime.validationStamp)
    for (const target of active.targets)
      (runtime.validationPendingTargets ??= new Set()).add(target);
  runtime.validationStamp = (runtime.validationStamp ?? 0) + 1;
  runtime.validationRequestStamp = runtime.validationStamp;
  (runtime.validationPendingTargets ??= new Set()).add(node);
  const epoch = runtime.validationEpoch;
  const load = runtime.validationLoadStamp;
  runtime.runValidation = () => {
    if (
      node.rootNode.isDisposed ||
      runtime.validationEpoch !== epoch ||
      runtime.validationLoadStamp !== load ||
      runtime.validationMode === ValidationMode.None ||
      runtime.validationStamp !== runtime.validationRequestStamp
    ) {
      runtime.validationPendingTargets = undefined;
      return false;
    }
    runPendingValidation(node, load, epoch, deliver);
    return true;
  };
  runtime.validationCadence ??= createValidationCadence(
    () => runtime.runValidation?.() ?? false,
    () => performance.now(),
  );
  runtime.validationCadence.request();
};
