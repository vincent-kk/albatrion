import type { Behavior } from '../../types/behavior';
import { finishNoInput } from '../utils/slots/finishNoInput';

/** Calculation row for the non-coercing null kind. */
export const nullBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'null',
  strategy: 'terminal',
});
