import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { openIssueChanges } from '../../validation/openIssueChanges';
import { handOverErrors } from '../utils/handOverErrors';

/**
 * Step P4 of the table for `continuations`: the record of a field that goes on under a new lifetime takes over what the
 * record of the ended one held of the user and the host, which is what a record keeps when its row only moves: its interaction
 * state with the history of the error display, and its errors (`handOverErrors`). Its first reading holds them already, so no event tells them.
 * @param scope - The outcome's publication scope, after the readings step.
 */
export function carryContinuations<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { outcome, retired, binding } = scope;
  if (!outcome.continuations.length) return;
  const { runtime } = scope.target.rootNode;
  const successors = new Map<unknown, Self>();
  for (const { ref, previousRef } of outcome.continuations) {
    const previous = retired.get(previousRef);
    const node = binding.records.get(ref);
    if (!previous || !node) continue;
    successors.set(previous, node);
    node.__state__ = previous.__state__;
    if (!runtime.revealBaselineNodes?.delete(previous)) continue;
    node.__revealBaseline__ = previous.__revealBaseline__;
    runtime.revealBaselineNodes.add(node);
  }
  handOverErrors(runtime, successors);
  // The issues of a value belong to other records where the new one divides it another way (`queueIssueChanges`).
  if (!runtime.effectiveValidationErrors?.length) return;
  const changes = openIssueChanges(runtime);
  changes.reassignedPaths = new Set([...changes.reassignedPaths, ...[...successors.values()].map(({ path }) => path)]);
}
