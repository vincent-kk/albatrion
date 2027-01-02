import { isBoolean } from '@winglet/common-utils/filter';

import type { GateCoordinate } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { keepAnswer } from './keepAnswer';
import { passesGate } from './passesGate';
import { readPlaceAnswer } from './readPlaceAnswer';

/**
 * Test whether an attached decision passes its required polarity. A joined condition is told from the ones behind it and is no
 * while they are undecided. Nothing asks for its other side, only whether it is refused, so an unknown decision gives a joined
 * condition and a single one the same answer.
 * @param state - The state with current gate decisions.
 * @param instance - Local and external occurrences of the reading unit.
 * @param coordinate - The required decision and polarity.
 * @param read - Reads the decision when it is not the one in effect.
 * @returns True for a known decision of the required polarity; for a refused condition true for any other, also an unknown one.
 */
export function matchesGate(
  state: Pick<FormReading, 'solved' | 'contentTemplate'>,
  instance: InstanceMap,
  coordinate: GateCoordinate,
  read?: ReadDecision,
): boolean {
  const { occurrence } = coordinate;
  const { place } = instance;
  const question = read && place?.questions.get(occurrence);
  if (question !== undefined)
    return readPlaceAnswer(instance, question, read!, (behind) =>
      matchesGate(state, place!.enclosingInstance, behind, read),
    );
  const joined =
    read && state.contentTemplate[instance[0]]?.joinedGates?.get(occurrence);
  if (joined)
    // A question has a number from 0 on, so an occurrence of the instance itself gets one below.
    return passesGate(
      keepAnswer(instance, -1 - occurrence, read, isBoolean, () =>
        joined.some((list) =>
          list.every((behind) => matchesGate(state, instance, behind, read)),
        ),
      ),
      coordinate,
    );
  const gate = instance[occurrence];
  return passesGate(read ? read(gate) : state.solved[gate], coordinate);
}
