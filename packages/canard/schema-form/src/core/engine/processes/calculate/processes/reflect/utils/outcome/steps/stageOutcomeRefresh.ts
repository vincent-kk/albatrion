import type { FieldNodeRecord } from '../../../../../../../structures/record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { stageRefreshMember } from '../utils/stageRefreshMember';

/**
 * Step P1 of the table for `touches`: the outcome's refresh member, staged while the readings
 * installed before are still recorded, so it runs before the readings step.
 * @param scope - The outcome's publication scope.
 */
export function stageOutcomeRefresh<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  stageRefreshMember(scope.delivery, scope.engine, scope.input, scope.outcome, scope.binding, scope.lifetime);
}
