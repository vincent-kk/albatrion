import type { replaySchedule } from './replaySchedule';
import type { LayoutFact } from './scheduleObservation';

/**
 * Preserve layout and public observations while comparing calls with the separate call oracle.
 * @param trace - Every observation captured from one isolated form history
 * @returns All observations except call order and successful gate attempt counts
 */
export function readSemanticTrace(trace: ReturnType<typeof replaySchedule>) {
  const { calls: _calls, attempts, layouts, ...observations } = trace;
  return {
    ...observations,
    attempts: attempts.filter(([, fact]) => observesOutcome(fact)),
    layouts: layouts.map(({ outcomes, ...layout }) => ({
      ...layout,
      outcomes: outcomes.filter(([, fact]) => observesOutcome(fact)),
    })),
  };
}

/** Check the outcomes whose presence carries semantic evidence across operations. */
function observesOutcome(fact: LayoutFact): boolean {
  return fact.error !== undefined || !Object.prototype.hasOwnProperty.call(fact, 'target');
}
