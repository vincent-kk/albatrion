import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';
import {
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import {
  OPERATION_KIND_ARRAY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { queueValidationIssueMoves } from '../../validation/queueValidationIssueMoves';
import { rekeyHeldIssues } from '../utils/rekeyHeldIssues';

/**
 * Step P3 of the table for `relocations` and `departures`, after both moved their records (MODEL.md:86, surviving
 * instances move with their memory; product `publishArrayValidationMoves.ts:15-41`, which the model leaves to
 * validation): after an array verb other than `update` that relocated or retired a record, every routed validator
 * issue below the array takes its item's current address or is dropped with a departed item, whoever holds it, and the
 * changed lists are announced (`queueValidationIssueMoves.ts`). No work when no issue is routed or nothing moved.
 * @param scope - The outcome's publication scope, after the relocation and departure steps.
 */
export function relocateHeldIssues<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { input, outcome, binding, retired, target } = scope;
  if (input.kind !== OPERATION_KIND_ARRAY || input.verb.kind === ARRAY_METHOD_UPDATE) return;
  if (!outcome.relocations.length && !retired.length) return;
  const root = target.rootNode;
  if (!root.runtime.routedValidationErrors?.length) return;
  const changes = new Map<string, string | undefined>();
  const inside: Self[] = [];
  for (const { ref, previousSegments } of outcome.relocations) {
    const node = binding.records.get(ref);
    if (!node) continue;
    changes.set(formatPath(previousSegments), node.path);
    inside.push(node);
  }
  for (const node of retired) {
    if (!isDescendantPath(node.path, target.path)) continue;
    changes.set(node.path, undefined);
    inside.push(node);
  }
  const moved = rekeyHeldIssues(root.runtime, target, changes, inside);
  if (moved) queueValidationIssueMoves(root, moved);
}
