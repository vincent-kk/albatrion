import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { isGateDecisionStale } from '../gates/isGateDecisionStale';
import type { EvaluatedGateOccurrence } from '../gates/type';

/**
 * Answer whether the host that evaluated a decision must decide again, and schedule it if so.
 * This is the one definition of that question: the decision read values that differ from what it
 * reads now. The owner becomes shape-dirty and its path dirty up to the root, so a running ancestor
 * computes it in its next round and a finished one is reached by the next root computation.
 * @param occurrence - Decision made in this settlement
 * @param owner - Live node that evaluated it; a detached owner decides nothing again
 * @param context - Settlement whose dirty indexes receive the owner
 * @returns Whether the owner was scheduled
 */
export const scheduleStaleDecision = <Self extends FieldNodeRecord<Self>>(
  occurrence: EvaluatedGateOccurrence,
  owner: Self,
  context: SettlementContext<Self>,
): boolean => {
  if (context.redecideMetrics) context.redecideMetrics.checks++;
  if (owner.isDetached || !isGateDecisionStale(occurrence, owner, context))
    return false;
  context.shapeDirtyPaths.add(owner.path);
  for (let path = owner.path; ; path = resolvePointer(path, $.Parent)) {
    context.dirtyPaths.add(path);
    if (!path) break;
  }
  return true;
};
