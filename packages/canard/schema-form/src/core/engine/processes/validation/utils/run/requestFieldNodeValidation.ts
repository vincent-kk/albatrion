import type { Fn } from '@aileron/declare';

import {
  VALIDATION_FAILURE_CODE_KEY,
} from '@/schema-form/core/engine/foundations/constants/validationDestination';

import { FormErrorCode } from '../../../../../../errors';
import type { FieldNodeRecord } from '../../../../structures/record';
import { ValidationMode } from '../../../../foundations/types/state';
import { createValidationCadence } from '../validationScheduling';
import type { ValidationIssue } from '../../types/issue';
import { isFieldNodeValidationCurrent } from '../read/isFieldNodeValidationCurrent';
import { isFieldNodeValidationLifetimeCurrent } from '../read/isFieldNodeValidationLifetimeCurrent';
import { readFieldNodeValidationCommit } from '../read/readFieldNodeValidationCommit';
import { retainEqualValidationIssues } from '../route/retainEqualValidationIssues';
import { routeValidationIssues } from '../route/routeValidationIssues';
import { failValidationCompile } from './failValidationCompile';
import { runFieldNodeValidation } from './runFieldNodeValidation';
import { settleFieldNodeValidation } from './settleFieldNodeValidation';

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
    const targets = runtime.validationPendingTargets ?? new Set([node]);
    runtime.validationPendingTargets = undefined;
    const stamp = runtime.validationStamp ?? 0;
    const running = { stamp, targets };
    runtime.activeValidationRun = running;
    const initialCommit = runtime.commitNumber ?? 0;
    const validatedValue = root.__outputValue__;
    const validatedContext = runtime.context;
    void runFieldNodeValidation(node)
      .then((result) => {
        if (runtime.activeValidationRun === running)
          runtime.activeValidationRun = undefined;
        if (!isFieldNodeValidationCurrent(node, load, epoch, stamp)) return;
        if (result === null) {
          settleFieldNodeValidation(node, stamp);
          return;
        }
        const commit = readFieldNodeValidationCommit(
          root,
          initialCommit,
          validatedValue,
          validatedContext,
        );
        if (commit === undefined) {
          for (const target of targets)
            (runtime.validationPendingTargets ??= new Set()).add(target);
          runtime.validationCadence?.request();
          return;
        }
        const issues = retainEqualValidationIssues(node, result);
        routeValidationIssues(targets, issues);
        runtime.validationResult = { commit, issues };
        settleFieldNodeValidation(node, stamp);
        if (isFieldNodeValidationCurrent(node, load, epoch, stamp, commit))
          deliver(issues, commit);
      })
      .catch((failure: unknown) => {
        if (runtime.activeValidationRun === running)
          runtime.activeValidationRun = undefined;
        if (
          !isFieldNodeValidationLifetimeCurrent(root, epoch) ||
          runtime.validationStamp !== stamp
        )
          return;
        settleFieldNodeValidation(node, stamp);
        if (!isFieldNodeValidationLifetimeCurrent(root, epoch)) return;
        if (
          failure !== null &&
          typeof failure === 'object' &&
          VALIDATION_FAILURE_CODE_KEY in failure &&
          failure.code === FormErrorCode.ValidatorCompileFailed
        )
          failValidationCompile(node, failure);
        else runtime.reportValidationFailure?.(failure);
      });
    return true;
  };
  runtime.validationCadence ??= createValidationCadence(
    () => runtime.runValidation?.() ?? false,
    () => performance.now(),
  );
  runtime.validationCadence.request();
};
