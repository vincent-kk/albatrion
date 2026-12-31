import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';
import {
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import {
  OPERATION_KIND_ARRAY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { queueValidationIssueMoves } from '../../validation/queueValidationIssueMoves';
import { rekeyHeldIssues } from '../utils/rekeyHeldIssues';

/**
 * Step P3 of the table for `relocations` and `departures`: after an array verb other than `update` that relocated or
 * retired a record, every routed validator issue below the array takes its item's current address or is dropped with a
 * departed item that no arrival goes on with, whoever holds it, and the changed lists are announced (`queueValidationIssueMoves.ts`). An issue is
 * found by its address before the verb, so the departed records must still hold theirs. No work when no issue is routed
 * or nothing moved.
 * @param scope - The outcome's publication scope, after the relocations step and before the departed records move.
 */
export function relocateHeldIssues<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { engine, input, outcome, binding, retired, target } = scope;
  if (input.kind !== OPERATION_KIND_ARRAY || input.verb.kind === ARRAY_METHOD_UPDATE) return;
  if (!outcome.relocations.length && !retired.size) return;
  const root = target.rootNode;
  const { routedValidationErrors, effectiveValidationErrors } = root.runtime;
  if (!routedValidationErrors?.length && !effectiveValidationErrors?.length)
    return;
  const changes = new Map<string, string | undefined>();
  const inside: Self[] = [];
  for (const { ref, previousSegments } of outcome.relocations) {
    const node = binding.records.get(ref);
    if (!node) continue;
    changes.set(formatPath(previousSegments), node.path);
    inside.push(node);
  }
  const successors = new Map<OccurrenceRef, OccurrenceRef>();
  for (const { ref, previousRef } of outcome.continuations)
    successors.set(previousRef, ref);
  for (const [ref, node] of retired) {
    if (!isDescendantPath(node.path, target.path)) continue;
    const successor = successors.get(ref);
    changes.set(node.path, successor === undefined ? undefined : formatPath(engine.read(successor)!.segments));
    inside.push(node);
  }
  const moved = rekeyHeldIssues(root.runtime, target, changes, inside);
  if (moved) queueValidationIssueMoves(root, moved);
}
