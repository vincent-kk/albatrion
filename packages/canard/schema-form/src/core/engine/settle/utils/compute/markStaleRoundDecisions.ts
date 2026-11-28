import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { scheduleStaleDecision } from './utils/scheduleStaleDecision';

/**
 * Schedule the owners of the decisions made during one host round that are stale at its end.
 * The window holds only the evaluations of this round, the host's own and those of the
 * descendants it computed, so the work follows what the round already did. Only the latest
 * decision of each occurrence is judged; an earlier one was already replaced.
 * @param context - Settlement whose decision log the round appended to
 * @param start - Log length when the round started
 * @returns Whether any owner was scheduled, which asks the host for another round
 */
export const markStaleRoundDecisions = <Self extends FieldNodeRecord<Self>>(
  context: SettlementContext<Self>,
  start: number,
): boolean => {
  const log = context.decisionLog;
  if (!log || log.length <= start) return false;
  let marked = false;
  const checked = new Set<object>();
  for (let index = log.length - 1; index >= start; index--) {
    const decision = log[index];
    if (checked.has(decision.occurrence)) continue;
    checked.add(decision.occurrence);
    if (scheduleStaleDecision(decision, context)) marked = true;
  }
  return marked;
};
