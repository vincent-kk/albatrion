import type { Behavior } from '../../types/behavior';
import { arrayBranchBehavior } from './branch/arrayBranchBehavior';
import { arrayTerminalBehavior } from './terminal/arrayTerminalBehavior';

/** Fixed calculation strategies selected by an analyzed array blueprint. */
export const arrayBehavior: Readonly<{ branch: Behavior; terminal: Behavior }> =
  Object.freeze({
    branch: arrayBranchBehavior,
    terminal: arrayTerminalBehavior,
  });
