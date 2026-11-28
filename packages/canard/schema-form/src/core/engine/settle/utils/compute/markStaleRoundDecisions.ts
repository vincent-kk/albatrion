import type { FieldNodeRecord } from '../../../record';
import type { SettlementContext } from '../../types/settlement';
import { scheduleStaleDecision } from './scheduleStaleDecision';

/**
 * Schedule the owners of the decisions made during one host round that are stale at its end.
 * The window holds only the evaluations of this round, the host's own and those of the
 * descendants it computed, so the work follows what the round already did.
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
  for (let index = start; index < log.length; index++) {
    const [occurrence, owner] = log[index];
    if (checked.has(occurrence)) continue;
    checked.add(occurrence);
    if (scheduleStaleDecision(occurrence, owner, context)) marked = true;
  }
  return marked;
};
