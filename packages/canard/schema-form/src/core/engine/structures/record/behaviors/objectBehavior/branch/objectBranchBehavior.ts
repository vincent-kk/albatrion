import type { Behavior } from '../../../types/behavior';
import { finishNoInput } from '../../utils/slots/finishNoInput';

/** Calculation row for an object whose active children settle separately. */
export const objectBranchBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'object',
  strategy: 'branch',
});
