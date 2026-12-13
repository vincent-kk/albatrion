import {
  INTERACTION_RESET_SCOPE_FORM,
} from '@/schema-form/core/engine/settle/constants/operation';

import type { FieldNodeRecord } from '../../../../../record';
import type { OutcomeScope } from '../../../types/outcomeScope';
import { resetInteractionRecords } from '../utils/resetInteractionRecords';

/**
 * Step P1 of the table: the outcome's `interactionResets`, before any record is rebound.
 * @param scope - The outcome's publication scope.
 */
export function resetOutcomeInteractions<Self extends FieldNodeRecord<Self>>(scope: OutcomeScope<Self>): void {
  const resets = scope.outcome.interactionResets;
  if (resets?.scope === INTERACTION_RESET_SCOPE_FORM) scope.binding.schemas = new WeakMap();
  if (resets) resetInteractionRecords(scope.binding, resets, scope.delivery);
}
