import { joinPublication } from './joinPublication';
import type { PublicationNode } from './PublicationNode';
import { publicationSize } from './publicationSize';

/**
 * Clip an occupied interval without visiting its interior leaves.
 * @param node - Sealed predecessor subtree
 * @param start - Inclusive rank in the subtree
 * @param end - Exclusive rank in the subtree
 * @returns The selected interval, sharing every wholly contained node.
 */
export function slicePublication(node: PublicationNode | undefined, start: number, end: number): PublicationNode | undefined {
  if (node === undefined || start >= end) return undefined;
  if (typeof node === 'number' || (start === 0 && end === node.size)) return node;
  const middle = publicationSize(node.left);
  if (end <= middle) return slicePublication(node.left, start, end);
  if (start >= middle) return slicePublication(node.right, start - middle, end - middle);
  return joinPublication(slicePublication(node.left, start, middle), slicePublication(node.right, 0, end - middle));
}
