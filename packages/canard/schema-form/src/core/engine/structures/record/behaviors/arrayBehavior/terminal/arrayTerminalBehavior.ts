import type { Behavior } from '../../../types/behavior';
import { finishNoInput } from '../../utils/slots/finishNoInput';

/** Calculation row for an opaque whole-array source value. */
export const arrayTerminalBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'array',
  strategy: 'terminal',
});
