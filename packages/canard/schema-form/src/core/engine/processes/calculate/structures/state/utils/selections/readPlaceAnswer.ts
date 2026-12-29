import { isBoolean } from '@winglet/common-utils/filter';

import type { GateCoordinate } from '../../../graph/types/selection';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { holdsEnough } from './holdsEnough';
import { keepAnswer } from './keepAnswer';

/**
 * Read what the place of an instance answers when its conditions are read otherwise than they are in effect. The decision
 * that was handed over holds for the one in effect only, so the conditions behind the answer are asked, each answer once in
 * a reading.
 * @param instance - The instance whose place answers.
 * @param question - The index of the question.
 * @param read - The reading; keeps its answers.
 * @param holds - Tells whether a condition of the enclosing instance holds in the reading.
 */
export const readPlaceAnswer = (
  instance: InstanceMap,
  question: number,
  read: ReadDecision,
  holds: (gate: GateCoordinate) => boolean,
): boolean =>
  keepAnswer(instance, question, read, isBoolean, () =>
    holdsEnough(instance.place!.answers[question], holds),
  );
