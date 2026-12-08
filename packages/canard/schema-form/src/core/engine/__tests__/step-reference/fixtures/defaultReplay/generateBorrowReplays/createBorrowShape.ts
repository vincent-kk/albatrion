import type { BorrowChoice, BorrowPart } from './composition';
import { createBorrowArrayPlacement } from './createBorrowArrayPlacement';
import { createBorrowBranchPlacement } from './createBorrowBranchPlacement';
import { createBorrowFeature } from './createBorrowFeature';
import { createBorrowTuplePlacement } from './createBorrowTuplePlacement';
import { placeBorrowParts } from './placeBorrowParts';

/**
 * Draw a feature at the current address or compose further draws in a seeded placement.
 * @param path - Authored address of the current record or item
 * @param depth - Remaining placement levels
 * @param pick - Shared bounded sampler
 * @returns A compositional subtree with operations at its live addresses
 */
export function createBorrowShape(path: string, depth: number, pick: BorrowChoice): BorrowPart {
  const placement = depth > 0 ? pick(10) : 0;
  if (placement < 3) return createBorrowFeature(path, pick);
  const nextDepth = depth - 1;
  if (placement === 3) {
    const name = 'member' + pick(13);
    const part = placeBorrowParts(path, [[name, createBorrowShape(path + '/' + name, nextDepth, pick)]], true);
    return { ...part, get observePaths() { return part.observePaths; }, features: ['nested containers', ...part.features] };
  }
  if (placement <= 5)
    return createBorrowArrayPlacement(path, createBorrowShape(path + '/0', nextDepth, pick), pick);
  if (placement === 6)
    return createBorrowTuplePlacement(path, (slot) => createBorrowShape(slot, nextDepth, pick), pick);
  return createBorrowBranchPlacement(path, [
    createBorrowShape(path + '/left', nextDepth, pick),
    createBorrowShape(path + '/right', nextDepth, pick),
  ], (['oneOf', 'anyOf', 'if'] as const)[placement - 7], pick);
}
