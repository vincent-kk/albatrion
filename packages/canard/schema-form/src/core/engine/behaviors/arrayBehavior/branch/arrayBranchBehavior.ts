import type { Behavior } from '../../../record';
import { finishNoInput } from '../../utils/slots/finishNoInput';

/** Calculation row for separately settled array positions and extras. */
export const arrayBranchBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'array',
  strategy: 'branch',
});
