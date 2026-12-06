import type { PublicationBranch, PublicationNode } from './PublicationNode';
import { publicationSize } from './publicationSize';
import { publicationWidth } from './publicationWidth';
import { readPublicationFirst } from './readPublicationFirst';

/**
 * Next branch identity. Module state on purpose: identities only need to differ, and a counter shared
 * by every rope in the realm is the one place that can guarantee it without threading an allocator.
 */
let nextBranch = 0;

/** @param node - Occupied subtree. @returns Its AVL height; a lifetime or gap leaf is 0. */
function readHeight(node: PublicationNode): number {
  return typeof node === 'number' || 'gap' in node ? 0 : node.height;
}

/**
 * Build one immutable branch with its summaries and a fresh identity.
 * @param left - Earlier subtree
 * @param right - Later subtree
 * @returns The branch over both, sharing them.
 */
export function createPublicationBranch(left: PublicationNode, right: PublicationNode): PublicationBranch {
  const split = readPublicationFirst(right);
  return {
    id: nextBranch++,
    left, right, size: publicationSize(left) + publicationSize(right),
    width: publicationWidth(left) + publicationWidth(right),
    first: readPublicationFirst(left) ?? split,
    split,
    height: Math.max(readHeight(left), readHeight(right)) + 1,
  };
}
