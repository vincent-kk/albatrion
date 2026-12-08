import { borrowFeaturePool } from './borrowFeaturePool';
import type { BorrowChoice, BorrowPart } from './composition';
import { createBorrowActionShape } from './createBorrowActionShape';
import { createBorrowCallbackPart } from './createBorrowCallbackPart';
import { createBorrowFlagReaders } from './createBorrowFlagReaders';
import { createBorrowOpenBoxes } from './createBorrowOpenBoxes';
import { createBorrowTuple } from './createBorrowTuple';
import { createBorrowVariantShape } from './createBorrowVariantShape';
import { createBorrowWideSiblings } from './createBorrowWideSiblings';

/**
 * Draw one mechanism from the same pool at every placement, with wide workloads weighted lower.
 * @param path - Occurrence address in the authored tree
 * @param pick - Shared bounded random stream for placement, shape and operations
 * @returns The schema, input and operations at this address
 */
export function createBorrowFeature(path: string, pick: BorrowChoice): BorrowPart {
  const regular = borrowFeaturePool.length - 1;
  const draw = pick(regular * 5 + 3);
  const feature = borrowFeaturePool[Math.min(regular, Math.floor(draw / 5))];
  const part = feature === 'dormant alternatives' ? createBorrowVariantShape(path, pick)
    : feature === 'tuple extra items' ? createBorrowTuple(path, pick)
    : feature === 'flag readers' ? createBorrowFlagReaders(path, pick)
    : feature === 'parent opens boxes' ? createBorrowOpenBoxes(path, pick)
    : feature === 'authored callbacks' ? createBorrowCallbackPart(path, pick)
    : feature === 'wide siblings' ? createBorrowWideSiblings(path, pick)
    : createBorrowActionShape(feature, path, pick);
  return {
    ...part, drawn: [feature], features: [...new Set([feature, ...part.features])],
    actions: part.actions.map(action => exercised => {
      const operations = action(exercised);
      if (operations.length) exercised?.add(path);
      return operations;
    }),
  };
}
