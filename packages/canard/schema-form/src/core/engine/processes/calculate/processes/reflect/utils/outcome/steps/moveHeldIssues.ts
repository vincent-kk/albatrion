import { ARRAY_METHOD_UPDATE } from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import { OPERATION_KIND_ARRAY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import { OUTCOME_BOUNDARY_NONE } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { moveVerdictItems } from '../../../../../../validate';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { readArrayLength } from '../../readings/readArrayLength';
import { hasHeldIssues } from '../../validation/hasHeldIssues';
import { openIssueChanges } from '../../validation/openIssueChanges';
import { moveItemIndex } from '../utils/moveItemIndex';

/**
 * Step P3 of the table for `relocations`: what the form keeps of its validations follows the items that an array verb moved. The array
 * still holds the length it had before the verb. No work before the first validation, for an `update`, which moves nothing, or for a
 * verb that changed nothing.
 * @param scope - The outcome's publication scope, before the readings are installed.
 */
export function moveHeldIssues<Self extends FieldNodeRecord<Self>>({ input, outcome, target }: OutcomeScope<Self>): void {
  const { runtime } = target.rootNode;
  if (!runtime.verdict || outcome.boundary === OUTCOME_BOUNDARY_NONE) return;
  if (input.kind !== OPERATION_KIND_ARRAY || input.verb.kind === ARRAY_METHOD_UPDATE) return;
  const { verb } = input;
  const itemCount = readArrayLength(target);
  const moveIndex = (index: number) => moveItemIndex(verb, itemCount, index);
  if (!hasHeldIssues(runtime.verdict)) {
    moveVerdictItems(runtime.verdict, target.path, moveIndex, new Map());
    return;
  }
  const changes = openIssueChanges(runtime);
  changes.isReshaped = true;
  moveVerdictItems(runtime.verdict, target.path, moveIndex, changes.movedIssues);
}
