import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import { OPERATION_KIND_ARRAY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import { OUTCOME_BOUNDARY_NONE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { isWithinPaths } from '../../../../../../validate';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { readArrayLength } from '../../readings/readArrayLength';
import { openIssueChanges } from '../../validation/openIssueChanges';
import { rekeyHeldIssues } from '../utils/rekeyHeldIssues';
import { createItemPathMover } from '../utils/rekeyHeldIssues/createItemPathMover';
import { sortChangedPlaces } from '../utils/rekeyHeldIssues/sortChangedPlaces';

/**
 * Step P3 of the table for `relocations`, `departures` and `arrivals`: what the form keeps of its verdicts follows the data. An array
 * verb other than `update` moves it with the items. The verdict of a place ends when its field goes or comes (`sortChangedPlaces`), and
 * the places that other nodes edit now are noted for the delivery (`queueIssueChanges`). The records still hold what they had before the
 * operation. No work before the first validation and none for an input that changed nothing.
 * @param scope - The outcome's publication scope, after the relocations step and before the readings are installed.
 */
export function relocateHeldIssues<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { engine, binding, input, outcome, target } = scope;
  const root = target.rootNode;
  if (outcome.boundary === OUTCOME_BOUNDARY_NONE || !root.runtime.validatedPaths) return;
  const verb = input.kind === OPERATION_KIND_ARRAY && input.verb.kind !== ARRAY_METHOD_UPDATE ? input.verb : undefined;
  const count = verb ? readArrayLength(target) : 0;
  const movePath = verb
    ? createItemPathMover({ path: target.path, count, nextCount: engine.read(binding.refs.get(target)!)!.itemCount }, verb)
    : (path: string) => path;
  const position = verb?.kind === ARRAY_METHOD_INSERT ? verb.index : verb?.kind === ARRAY_METHOD_PUSH ? count : '';
  const { ended, begun, reassigned } = sortChangedPlaces(scope, movePath, verb && target.path + '/' + position);
  if (!verb && !ended.size && !begun.size && !reassigned.size) return;
  rekeyHeldIssues(root, movePath, (path) => {
    if (isWithinPaths(path, ended)) return null;
    const next = movePath(path);
    return next !== null && isWithinPaths(next, begun) ? null : next;
  });
  const changes = openIssueChanges(root.runtime);
  changes.reassignedPaths = new Set([...changes.reassignedPaths, ...reassigned]);
}
