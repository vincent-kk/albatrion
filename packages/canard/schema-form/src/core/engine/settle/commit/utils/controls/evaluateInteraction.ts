import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { InstanceId } from '../../../types/address';
import type { CommitInput } from '../../../types/commit';
import type { FieldMemory } from '../../../types/fieldMemory';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { StoreOverlay } from '../../../utils/operation/StoreOverlay';
import { EMPTY_FIELD_MEMORY } from '../../../utils/operation/emptyFieldMemory';
import { evaluateCommitPredicate } from '../../../utils/operation/evaluateCommitPredicate';
import { isWithinPath } from '../../../utils/operation/isWithinPath';

/**
 * Evaluate commit interaction predicates and save only current attachment decisions.
 * @param input - Selected complete solution and previous baseline
 * @param memory - Pending persistent memory for live lifetimes
 * @param evaluations - Consumer for declarations that attempted evaluation
 * @returns Identities cleared at this commit
 */
export function evaluateInteraction(
  input: Extract<CommitInput, { kind: 'solved' }>,
  memory: StoreOverlay<InstanceId, FieldMemory>,
  evaluations: DeclarationEvaluation[],
): InstanceId[] {
  const decisions = new Map<InstanceId, Map<string, boolean>>();
  const cleared = new Set<InstanceId>();
  for (const { rule, predicate, context } of input.solved.resetInteraction) {
    const { instance, declaration, schemaPath } = rule;
    const reading = input.solved.fields.get(instance);
    if (!reading) continue;
    const old = input.memory.get(instance);
    const previous = old?.resetInteractionDecisions.find(
      (entry) => entry.declaration === declaration,
    )?.value;
    let value: boolean | undefined;
    try {
      value =
        typeof predicate === 'boolean'
          ? predicate
          : evaluateCommitPredicate(predicate, context, input.solved);
      evaluations.push({ declaration, instance });
      if (
        value &&
        (!input.baseline.fields.has(instance) ||
          previous === false ||
          input.loadScopes.some((scope) => isWithinPath(scope, reading.path)))
      )
        cleared.add(instance);
    } catch (cause) {
      value = previous;
      evaluations.push({
        instance,
        declaration,
        error: new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          'Interaction reset condition failed',
          {
            cause,
            path: context.dataPath,
            schemaPath,
          },
        ),
      });
    }
    if (value === undefined) continue;
    let attached = decisions.get(instance);
    if (!attached) {
      attached = new Map();
      decisions.set(instance, attached);
    }
    attached.set(declaration, value);
  }
  for (const instance of new Set([...memory.keys(), ...decisions.keys()])) {
    if (!input.solved.fields.has(instance)) {
      memory.set(instance, undefined);
      continue;
    }
    const before = memory.get(instance) ?? EMPTY_FIELD_MEMORY;
    const attached = decisions.get(instance);
    if (
      attached ||
      cleared.has(instance) ||
      before.resetInteractionDecisions.length
    ) {
      const reset = cleared.has(instance);
      memory.set(instance, {
        ...before,
        isEdited: !reset && before.isEdited,
        isTouched: !reset && before.isTouched,
        resetInteractionDecisions: attached
          ? Array.from(attached, ([declaration, value]) => ({
              declaration,
              value,
            }))
          : [],
      });
    }
  }
  return [...cleared];
}
