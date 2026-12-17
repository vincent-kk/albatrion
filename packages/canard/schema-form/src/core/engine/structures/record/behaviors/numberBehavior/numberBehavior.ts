import type { Behavior } from '../../types/behavior';
import { finishNoInput } from '../utils/slots/finishNoInput';

/** Calculation row for finite number and integer declarations. */
export const numberBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'number',
  strategy: 'terminal',
});
