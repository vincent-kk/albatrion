import type { PublicationNode } from './PublicationNode';
import { publicationWidth } from './publicationWidth';

/**
 * Enumerate the occupied positions of a position interval with their leaves, skipping holes.
 * @param node - Root of a sequence
 * @param from - Inclusive position
 * @param until - Exclusive position
 * @returns Position and leaf pairs in sequence order, in O(k + height) steps for k leaves.
 */
export function* readPublicationEntries(
  node: PublicationNode | undefined, from: number, until: number,
): Generator<readonly [number, number]> {
  const nodes = [node];
  const offsets = [0];
  for (let top = 0; top >= 0;) {
    const current = nodes[top];
    const offset = offsets[top--];
    const width = publicationWidth(current);
    if (current === undefined || offset >= until || offset + width <= from) continue;
    if (typeof current === 'number') { yield [offset, current]; continue; }
    if ('gap' in current) continue;
    nodes[++top] = current.right;
    offsets[top] = offset + publicationWidth(current.left);
    nodes[++top] = current.left;
    offsets[top] = offset;
  }
}
