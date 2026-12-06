import type { BorrowChoice, BorrowPart } from './composition';
import { placeBorrowParts } from './placeBorrowParts';

/**
 * Grow bounded objects and editable homogeneous lists with independently chosen widths.
 * @param path - Live address of this container or leaf
 * @param depth - Remaining container levels
 * @param pick - Replay-local bounded sampler
 * @returns Matching authored data with actions dosed to one list's local cardinality
 */
export function createBorrowContainers(path: string, depth: number, pick: BorrowChoice): BorrowPart {
  // MODEL Templates admits homogeneous items and named fields; each datum has one owner.
  if (depth === 0) return { schema: { type: 'number' }, value: pick(23), features: [], actions: [] };
  if (pick(3) === 0) {
    const item = createBorrowContainers(path + '/0', depth - 1, pick);
    const value = Array.from({ length: 2 }, () => structuredClone(item.value));
    return {
      schema: { type: 'array', items: item.schema }, value,
      features: ['nested containers', ...item.features],
    observePaths: item.observePaths,
      placements: [...(item.placements ?? []), { location: 'item', features: item.features }],
      actions: [...item.actions, () => [
        { kind: 'insert', path, index: 2, value: structuredClone(item.value) },
        { kind: 'move', path, from: 2, to: 1 },
        { kind: 'remove', path, index: 2 },
      ]],
    };
  }
  const entries = Array.from({ length: 1 + pick(3) }, (_, index) => {
    const key = 'k' + index + '_' + pick(4);
    return [key, createBorrowContainers(path + '/' + key, depth - 1, pick)] as const;
  });
  const part = placeBorrowParts(path, entries);
  return { ...part, features: ['nested containers', ...part.features] };
}
