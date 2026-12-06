import type { PublicationBranch, PublicationNode } from './PublicationNode';
import { PublicationSlot } from './PublicationSlot';
import { publicationSize } from './publicationSize';
import { publicationWidth } from './publicationWidth';
import { readPublicationFirst } from './readPublicationFirst';
import { readPublicationHead } from './readPublicationHead';
import { readPublicationTail } from './readPublicationTail';

/** @param node - A rope node. @returns Its height; leaves are 0. */
function readHeight(node: PublicationNode): number {
  return typeof node === 'number' || 'gap' in node ? 0 : node.height;
}

/**
 * Build one balanced branch over two adjacent ropes, keyed by the leaf pair at their boundary.
 * @param left - Rope of the earlier positions
 * @param right - Rope of the later positions
 * @returns The branch with its aggregates, first and last leaves, and boundary key.
 * @throws Error when both boundary leaves are gap leaves: only `joinPublication` builds branches,
 *   and it merges two meeting gaps first.
 */
export function createPublicationBranch(left: PublicationNode, right: PublicationNode): PublicationBranch {
  const rightStart = readPublicationHead(right);
  const leftEnd = readPublicationTail(left);
  const boundary = rightStart ?? leftEnd;
  if (boundary === undefined) throw new Error('A publication branch never separates two gap leaves');
  return {
    left, right, size: publicationSize(left) + publicationSize(right),
    width: publicationWidth(left) + publicationWidth(right),
    head: readPublicationHead(left),
    tail: readPublicationTail(right),
    key: boundary,
    slot: rightStart === undefined ? PublicationSlot.LeftEnd : PublicationSlot.RightStart,
    first: readPublicationFirst(left) ?? readPublicationFirst(right),
    height: Math.max(readHeight(left), readHeight(right)) + 1,
  };
}
