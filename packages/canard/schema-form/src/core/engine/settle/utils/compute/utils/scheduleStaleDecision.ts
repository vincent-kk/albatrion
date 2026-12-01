import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../record';
import type { SettlementContext } from '../../../types/settlement';
import { isGateDecisionStale } from '../../gates/isGateDecisionStale';
import type { GateDecision } from '../../gates/type';

/**
 * Answer whether the host that evaluated a decision must decide again, and schedule it if so.
 * This is the one definition of that question: deciding now would give another result. The
 * owner becomes shape-dirty and its path dirty up to the root, so a running ancestor computes it
 * in its next round and a finished one is reached by the next root computation.
 * @param decision - Decision made in this settlement
 * @param context - Settlement whose dirty indexes receive the owner
 * @returns Whether the owner was scheduled
 */
export const scheduleStaleDecision = <Self extends FieldNodeRecord<Self>>(
  decision: GateDecision<Self>,
  context: SettlementContext<Self>,
): boolean => {
  if (context.redecideMetrics) context.redecideMetrics.checks++;
  const owner = decision.owner;
  if (owner.isDetached || !isGateDecisionStale(decision, context)) return false;
  context.shapeDirtyPaths.add(owner.path);
  for (let path = owner.path; ; path = resolvePointer(path, $.Parent)) {
    context.dirtyPaths.add(path);
    if (!path) break;
  }
  return true;
};
