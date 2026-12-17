import type { Behavior } from '../../types/behavior';
import { finishNoInput } from '../utils/slots/finishNoInput';

/** Calculation row for boolean declarations. */
export const booleanBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'boolean',
  strategy: 'terminal',
});
