import type { ReplayOperation } from '../types';
import type { BorrowChoice } from './composition';

/**
 * Schedule registration and toggles against the current activity of a sibling field.
 * @param path - Live record address
 * @param target - Authored local key with an active control
 * @param pick - Stream selecting callback values and next valid action
 * @param listener - Whether this occurrence offers registration
 * @returns One active-state operation and a planner reset
 */
export function createBorrowInactiveActions(
  path: string, target: string, pick: BorrowChoice, listener: boolean,
) {
  let enabled = true;
  let registered = false;
  return {
    reset() { enabled = true; registered = false; },
    advance(): readonly ReplayOperation[] {
      if (enabled && !registered && listener && pick(3) !== 0) {
        registered = true;
        return [{ kind: 'onInactive', path: path + '/' + target, value: -1 - pick(31) }];
      }
      enabled = !enabled;
      if (!enabled) registered = false;
      return [{ kind: 'write', path: path + '/enabled', value: enabled }];
    },
  };
}
