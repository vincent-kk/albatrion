import type { Behavior } from '../../types/behavior';
import { finishStringInput } from '../utils/slots/finishStringInput';

/** Calculation row for a non-null kind union with optional null membership. */
export const unionBehavior: Behavior = Object.freeze({
  finishInput: finishStringInput,
  type: 'union',
  strategy: 'terminal',
});

/** Union branch row. Child liveness and container values are published by settlement. */
export const unionBranchBehavior: Behavior = Object.freeze({
  ...unionBehavior,
  strategy: 'branch',
});
