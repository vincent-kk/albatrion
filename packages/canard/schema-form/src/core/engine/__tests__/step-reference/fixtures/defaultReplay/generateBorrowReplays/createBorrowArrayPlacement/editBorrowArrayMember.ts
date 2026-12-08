import type { ReplayOperation } from '../../types';
import type { BorrowChoice } from '../composition';

/**
 * Draw an edit which keeps the tracked feature at the first homogeneous item.
 * @param path - Live array address
 * @param size - Current number of available items
 * @param supply - Fresh value for an inserted or replaced item
 * @param pick - Stream selecting among membership edits
 * @returns One valid operation, the next size and whether it installs the tracked first item anew
 */
export function editBorrowArrayMember(
  path: string, size: number, supply: () => unknown, pick: BorrowChoice,
): { operation: ReplayOperation; size: number; replacesFeature?: true } {
  if (size === 0) return { operation: { kind: 'push', path, value: supply() }, size: 1, replacesFeature: true };
  switch (pick(4)) {
    case 0: return { operation: { kind: 'insert', path, index: 1 + pick(size), value: supply() }, size: size + 1 };
    case 1: return { operation: { kind: 'push', path, value: supply() }, size: size + 1 };
    case 2: if (size > 1) return { operation: { kind: 'pop', path }, size: size - 1 }; break;
    case 3: if (size > 1) return { operation: { kind: 'update', path, index: size - 1, value: supply() }, size }; break;
  }
  return { operation: { kind: 'update', path, index: 0, value: supply() }, size, replacesFeature: true };
}
