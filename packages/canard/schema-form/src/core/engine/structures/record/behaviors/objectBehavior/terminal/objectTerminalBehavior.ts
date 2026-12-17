import type { Behavior } from '../../../types/behavior';
import { finishNoInput } from '../../utils/slots/finishNoInput';

/** Calculation row for an opaque whole-object input. */
export const objectTerminalBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'object',
  strategy: 'terminal',
});
