import type { ReplayOperation } from '../types';
import type { BorrowChoice } from './composition';

/**
 * Sample edits from the verbs valid for the installed length, preserving any protected prefix.
 * @param path - Address of the live array
 * @param initialLength - Length restored by a load or reset
 * @param nextValue - Stream-backed factory for a newly assigned item
 * @param pick - Replay-local bounded sampler
 * @param protectedPrefix - Earliest editable index
 * @returns State-aware edit, move and clear actions and a planner reset
 */
export function createBorrowArrayActions(
  path: string, initialLength: number, nextValue: () => unknown, pick: BorrowChoice,
  protectedPrefix = 0,
) {
  let length = initialLength;
  const boundary = (last: number) =>
    pick(3) === 0 ? protectedPrefix : pick(2) ? last : protectedPrefix + pick(last - protectedPrefix + 1);
  const actions: ReadonlyArray<() => ReplayOperation> = [
    () => ({ kind: 'insert', path, index: boundary(length), value: nextValue() }),
    () => ({ kind: 'push', path, value: nextValue() }),
    () => ({ kind: 'update', path, index: boundary(length - 1), value: nextValue() }),
    () => ({ kind: 'remove', path, index: boundary(length - 1) }),
    () => ({ kind: 'pop', path }),
  ];
  return {
    get length() { return length; },
    reset() { length = initialLength; },
    install(): ReplayOperation {
      const operation = actions[0]();
      length++;
      return operation;
    },
    clear(): readonly ReplayOperation[] {
      if (length === 0 || protectedPrefix > 0) return [];
      length = 0;
      return [{ kind: 'clear', path }];
    },
    move(): readonly ReplayOperation[] {
      if (length - protectedPrefix < 2) return [];
      const from = boundary(length - 1);
      const destination = boundary(length - 1);
      const to = destination === from ? (from === length - 1 ? protectedPrefix : from + 1) : destination;
      return [{ kind: 'move', path, from, to }];
    },
    edit(): readonly ReplayOperation[] {
      const count = length - protectedPrefix;
      const choices = [0, 1, ...(count > 0 ? [2, 3, 4] : [])];
      const operation = actions[choices[pick(choices.length)]]();
      switch (operation.kind) {
        case 'insert': case 'push': length++; break;
        case 'remove': case 'pop': length--; break;
      }
      return [operation];
    },
  };
}
