import type { Behavior } from '../../types/behavior';
import { finishNoInput } from '../utils/slots/finishNoInput';

/** Calculation row for a group of references to real sibling nodes. */
export const virtualBehavior: Behavior = Object.freeze({
  finishInput: finishNoInput,
  type: 'virtual',
  strategy: 'branch',
});
