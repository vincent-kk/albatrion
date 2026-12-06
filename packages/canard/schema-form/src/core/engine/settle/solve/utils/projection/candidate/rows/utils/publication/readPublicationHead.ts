import type { InstanceId } from '../../../../../../../types/address';
import type { PublicationNode } from './PublicationNode';

/**
 * Read the first leaf of a rope when it is a lifetime.
 * @param node - Rope root, or absence for an empty rope
 * @returns The first leaf's lifetime, or absence when the rope is empty or starts with a gap leaf.
 */
export function readPublicationHead(node: PublicationNode | undefined): InstanceId | undefined {
  return node === undefined || typeof node === 'number' ? node : 'gap' in node ? undefined : node.head;
}
