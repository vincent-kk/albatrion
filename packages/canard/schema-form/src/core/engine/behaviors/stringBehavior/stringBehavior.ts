import type { Behavior } from '../../record';
import { finishStringInput } from '../utils/slots/finishStringInput';

/** Calculation row for scalar string nodes. */
export const stringBehavior: Behavior = Object.freeze({
  finishInput: finishStringInput,
  type: 'string',
  strategy: 'terminal',
});
