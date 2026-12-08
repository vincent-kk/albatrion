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
  const listenerPath = path + '/' + target;
  let enabled = true;
  let registered = false;
  return {
    reset() { enabled = true; registered = false; },
    advance(exercised?: Set<string>): readonly ReplayOperation[] {
      if (enabled && !registered && listener && pick(3) !== 0) {
        registered = true;
        const draw = pick(31);
        const registration: ReplayOperation = draw % 2
          ? { kind: 'onInactive', path: listenerPath, value: -1 - draw }
          : { kind: 'onInactive', path: listenerPath, resolver: (value: unknown) => {
            if (typeof value === 'number') return -value;
            if (!value || typeof value !== 'object') return undefined;
            const n = Reflect.get(value, 'n');
            return typeof n === 'number' ? { n: -n } : undefined;
          } };
        if (!exercised) return [registration];
        enabled = false;
        registered = false;
        return [registration, { kind: 'write', path: path + '/enabled', value: false }];
      }
      enabled = !enabled;
      if (!enabled) registered = false;
      return [{ kind: 'write', path: path + '/enabled', value: enabled }];
    },
  };
}
