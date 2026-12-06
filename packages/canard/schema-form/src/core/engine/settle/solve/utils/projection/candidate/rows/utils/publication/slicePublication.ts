import { createPublicationGap } from './createPublicationGap';
import { joinPublication } from './joinPublication';
import type { PublicationNode } from './PublicationNode';
import { publicationWidth } from './publicationWidth';

/**
 * Clip a position interval without visiting its interior leaves; without holes, positions are ranks.
 * @param node - Sealed predecessor subtree
 * @param start - Inclusive position in the subtree
 * @param end - Exclusive position in the subtree
 * @returns The selected interval, sharing every wholly contained node; a clipped gap leaf keeps the clipped width.
 */
export function slicePublication(node: PublicationNode | undefined, start: number, end: number): PublicationNode | undefined {
  if (node === undefined || start >= end) return undefined;
  if (typeof node === 'number') return node;
  if ('gap' in node) return end - start === node.gap ? node : createPublicationGap(end - start);
  if (start === 0 && end === node.width) return node;
  const middle = publicationWidth(node.left);
  if (end <= middle) return slicePublication(node.left, start, end);
  if (start >= middle) return slicePublication(node.right, start - middle, end - middle);
  return joinPublication(slicePublication(node.left, start, middle), slicePublication(node.right, 0, end - middle));
}
