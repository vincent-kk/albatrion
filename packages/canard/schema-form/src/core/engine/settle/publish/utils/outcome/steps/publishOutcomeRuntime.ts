import type { FieldNodeRecord } from '../../../../../record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { publishInactiveRoot } from '../utils/publishInactiveRoot';
import { publishRuntimeFacts } from '../utils/publishRuntimeFacts';

/**
 * Step P6 of the table for `boundary`: the root's context, load baseline and commit
 * number; later steps read the commit number from `scope.commitNumber`.
 * @param scope - The outcome's publication scope; `commitNumber` is set.
 */
export function publishOutcomeRuntime<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  if (scope.input.kind === 'load' && scope.input.scope === 'mount' && scope.outcome.arrivals.length === 0 && !scope.engine.read(scope.engine.rootRef))
    publishInactiveRoot(scope.delivery.root, scope.delivery);
  scope.commitNumber = publishRuntimeFacts(scope.target.rootNode, scope.engine.context, scope.delivery);
}
