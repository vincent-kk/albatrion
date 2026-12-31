import type { PlacedStanding } from '../../../graph/types/relation';
import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { isPlacedStanding } from './isPlacedStanding';
import { isSlotStandings } from './isSlotStandings';
import { keepAnswer } from './keepAnswer';
import { matchesGate } from './matchesGate';

/**
 * Read where a declaration that can stand at several places does in an instance.
 * @param state - The state with the current decisions.
 * @param instance - The instance of the template.
 * @param occurrence - The occurrence that holds it in the template.
 * @param read - Reads the decisions when they are not those in effect; the conditions of the ways are asked then.
 * @returns Undefined while nothing decided it.
 */
export function readStandingAt(
  state: Pick<FormReading, 'solved' | 'contentTemplate'>,
  instance: InstanceMap,
  occurrence: number,
  read?: ReadDecision,
): PlacedStanding | undefined {
  const { place } = instance;
  const question = read && place?.questions.get(occurrence);
  if (question !== undefined) {
    const { selectStanding } = place!.answers[question];
    return keepAnswer(instance, question, read!, isPlacedStanding, () =>
      selectStanding!((around) =>
        readStandingAt(state, place!.enclosingInstance, around, read),
      ),
    );
  }
  const walked =
    read &&
    state.contentTemplate[instance[0]]?.walkedStandings?.get(occurrence);
  if (walked) {
    const { slotReaders } = state.contentTemplate[instance[0]];
    // A question has a number from 0 on, so an occurrence of the instance itself gets one below.
    const standings = keepAnswer(
      instance,
      -1 - walked.slot,
      read,
      isSlotStandings,
      () =>
        slotReaders!.get(walked.slot)!.walk(
          (gate) => matchesGate(state, instance, gate, read),
          (around) => readStandingAt(state, instance, around, read),
        ),
    );
    return walked.find(standings);
  }
  const standing = state.solved[instance[occurrence]];
  return isPlacedStanding(standing) ? standing : undefined;
}
