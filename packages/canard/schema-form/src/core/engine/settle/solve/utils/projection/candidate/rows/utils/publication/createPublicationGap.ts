import type { PublicationGap } from './PublicationNode';

/**
 * Make a leaf of consecutive holes.
 * @param width - Number of positions, a positive integer
 * @returns The gap leaf.
 * @throws RangeError when the width is not a positive integer.
 */
export function createPublicationGap(width: number): PublicationGap {
  if (!Number.isInteger(width) || width < 1) throw new RangeError('A publication gap spans at least one position');
  return { gap: width };
}
