import type { ReplayOperation } from '../../types';

/**
 * Follow the same homogeneous item through one requested membership edit.
 * @param index - Previous tracked item, or undefined after its removal
 * @param length - Array length before the edit
 * @param operation - Array action prepared at that length
 * @returns The new index, adopting a newly inserted item if the previous item retired
 */
export function readBorrowArrayIndex(index: number | undefined, length: number, operation: ReplayOperation) {
  switch (operation.kind) {
    case 'clear': return undefined;
    case 'push': return index ?? length;
    case 'insert': return index === undefined ? operation.index : index + Number(operation.index <= index);
    case 'pop': return index === length - 1 ? undefined : index;
    case 'remove':
      return index === undefined || index === operation.index ? undefined : index - Number(operation.index < index);
    case 'move': {
      const { from, to } = operation;
      if (index === undefined || from === index) return index === undefined ? undefined : to;
      return index - Number(from < index && index <= to) + Number(to <= index && index < from);
    }
    default: return index;
  }
}
