import type { InstanceId } from '../../../../../../../types/address';
import type { PublicationNode } from './PublicationNode';
import { publicationWidth } from './publicationWidth';

/**
 * Read the lifetime at one position, descending one branch per level.
 * @param node - Publication subtree
 * @param position - Zero-based position, holes included
 * @returns The lifetime there, or absence for a hole or a position outside the subtree.
 */
export function readPublicationAt(node: PublicationNode | undefined, position: number): InstanceId | undefined {
  if (position < 0 || position >= publicationWidth(node)) return undefined;
  let current = node;
  let offset = position;
  while (current !== undefined && typeof current !== 'number' && !('gap' in current)) {
    const middle = publicationWidth(current.left);
    if (offset < middle) current = current.left;
    else {
      offset -= middle;
      current = current.right;
    }
  }
  return typeof current === 'number' ? current : undefined;
}
