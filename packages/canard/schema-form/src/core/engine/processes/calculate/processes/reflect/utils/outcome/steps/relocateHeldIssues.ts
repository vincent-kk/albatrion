import { ARRAY_METHOD_REMOVE, ARRAY_METHOD_UPDATE } from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import { OPERATION_KIND_ARRAY } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import { formatPath } from '../../../../../structures/state/utils/address/formatPath';
import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { isWithinPaths } from '../../../../../../validate';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { readArrayLength } from '../../readings/readArrayLength';
import { queueValidationIssueMoves } from '../../validation/queueValidationIssueMoves';
import { rekeyHeldIssues } from '../utils/rekeyHeldIssues';
import { createItemPathMover } from '../utils/rekeyHeldIssues/createItemPathMover';
import { listHiddenPaths } from '../utils/rekeyHeldIssues/listHiddenPaths';

/**
 * Step P3 of the table for `relocations` and `departures`: after an array verb other than `update`, what the form keeps of its
 * verdicts follows the items (`rekeyHeldIssues`), what it keeps of a field that the verb hid ends, and the changed lists are announced.
 * Where an item came under another declaration or past the last one, or back, its issues belong to other nodes, which the delivery finds
 * (`placeKeptIssues`). The array still holds the length it had before the verb. No work before the first validation.
 * @param scope - The outcome's publication scope, after the relocations step and before the readings are installed.
 */
export function relocateHeldIssues<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const { engine, input, outcome, retired, target, delivery } = scope;
  if (input.kind !== OPERATION_KIND_ARRAY || input.verb.kind === ARRAY_METHOD_UPDATE) return;
  const root = target.rootNode;
  if (!root.runtime.validatedPaths) return;
  const count = readArrayLength(target);
  const hidden = listHiddenPaths(scope);
  const moveItemPath = createItemPathMover(target.path, input.verb, count);
  const movePath = (path: string) => (hidden.size && isWithinPaths(path, hidden) ? null : moveItemPath(path));
  const moved = rekeyHeldIssues(root, movePath);
  if (!moved) return;
  queueValidationIssueMoves(root, moved);
  const items = target.path + '/';
  const added = input.verb.kind === ARRAY_METHOD_REMOVE ? undefined : items + ('index' in input.verb ? input.verb.index : count);
  const isRedeclared =
    [...retired.values()].some(({ path }) => path.startsWith(items) && movePath(path) !== null) ||
    outcome.arrivals.some((ref) => {
      const path = formatPath(engine.read(ref)!.segments);
      return path.startsWith(items) && path !== added && !path.startsWith(added + '/');
    });
  if (isRedeclared) (delivery.reassignedNodes ??= new Set()).add(target);
}
