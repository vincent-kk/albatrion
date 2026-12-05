import { joinPublication } from './joinPublication';
import type { PublicationNode } from './PublicationNode';

/**
 * Build a balanced spine for a consecutive batch of reached lifetimes.
 * @param values - Lifetime leaves in current order
 * @param start - Included offset of the batch
 * @param end - Excluded offset of the batch
 * @returns The ordered batch tree, with linear work in the number of leaves.
 */
export function buildPublication(values: readonly number[], start = 0, end = values.length): PublicationNode | undefined {
  if (end === start) return undefined;
  if (end === start + 1) return values[start];
  const middle = start + Math.floor((end - start) / 2);
  return joinPublication(buildPublication(values, start, middle), buildPublication(values, middle, end));
}
