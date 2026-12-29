import type { PlacedStanding } from '../../../graph/types/relation';
import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { isPlacedStanding } from './isPlacedStanding';
import { keepAnswer } from './keepAnswer';
import { matchesGate } from './matchesGate';

/**
 * Read where a root declaration stands at the place of an instance.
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
  if (question === undefined) {
    const standing = state.solved[instance[occurrence]];
    return isPlacedStanding(standing) ? standing : undefined;
  }
  const { conditionLists, standing } = place!.answers[question];
  return keepAnswer(instance, question, read!, isPlacedStanding, () =>
    standing!(
      (way) =>
        conditionLists[way].every((gate) =>
          matchesGate(state, place!.enclosing, gate, read),
        ),
      (around) => readStandingAt(state, place!.enclosing, around, read),
    ),
  );
}
