import { isBoolean } from '@winglet/common-utils/filter';

import type { GateCoordinate } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { keepAnswer } from './keepAnswer';
import { readPlaceAnswer } from './readPlaceAnswer';

/**
 * Test whether an attached decision passes its required polarity.
 * @param state - The state with current gate decisions.
 * @param instance - Local and external occurrences of the reading unit.
 * @param coordinate - The required decision and polarity.
 * @param read - Reads the decision when it is not the one in effect.
 * @returns True for a known decision of the required polarity.
 */
export function matchesGate(
  state: Pick<FormReading, 'solved' | 'contentTemplate'>,
  instance: InstanceMap,
  coordinate: GateCoordinate,
  read?: ReadDecision,
): boolean {
  const { occurrence, negated } = coordinate;
  const { place } = instance;
  const question = read && place?.questions.get(occurrence);
  if (question !== undefined)
    return readPlaceAnswer(instance, question, read!, (behind) =>
      matchesGate(state, place!.enclosing, behind, read),
    );
  const ways =
    read && state.contentTemplate[instance[0]]?.joinedGates?.get(occurrence);
  if (ways)
    // A question has a number from 0 on, so an occurrence of the instance itself gets one below.
    return (
      keepAnswer(instance, -1 - occurrence, read, isBoolean, () =>
        ways.some((way) =>
          way.every((behind) => matchesGate(state, instance, behind, read)),
        ),
      ) === !negated
    );
  const gate = instance[occurrence];
  return (read ? read(gate) : state.solved[gate]) === !negated;
}
