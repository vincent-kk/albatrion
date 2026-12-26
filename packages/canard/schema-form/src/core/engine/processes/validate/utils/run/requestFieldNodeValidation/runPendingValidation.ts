import type { Fn } from '@aileron/declare';

import type { FieldNodeRecord } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import { isFieldNodeValidationCurrent } from '../../read/isFieldNodeValidationCurrent';
import { isFieldNodeValidationLifetimeCurrent } from '../../read/isFieldNodeValidationLifetimeCurrent';
import { readFieldNodeValidationCommit } from '../../read/readFieldNodeValidationCommit';
import { retainEqualValidationIssues } from '../../route/retainEqualValidationIssues';
import { routeValidationIssues } from '../../route/routeValidationIssues';
import { failAutomaticValidation } from '../failAutomaticValidation';
import { runFieldNodeValidation } from '../runFieldNodeValidation';
import { settleFieldNodeValidation } from '../settleFieldNodeValidation';

/**
 * Validate the form's current output for every scope requested so far, and route the verdict when it is still current.
 * A verdict of an outdated output is dropped and its scopes are requested again.
 * @param node - Occurrence that requested the run; the only scope when none is pending
 * @param load - Load the request belongs to
 * @param epoch - Validation lifetime the request belongs to
 * @param deliver - Emits the routed issues as their own wave
 * @returns Nothing; the run finishes later, and its failure is handled here
 */
export const runPendingValidation = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  load: number | undefined,
  epoch: number | undefined,
  deliver: Fn<[issues: readonly ValidationIssue[], commit: number]>,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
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
      failAutomaticValidation(node, failure);
    });
};
