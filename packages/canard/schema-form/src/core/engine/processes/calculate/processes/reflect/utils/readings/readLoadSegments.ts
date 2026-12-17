import type { FieldNodeRecord } from '../../../../../../structures/record';
import { getCachedPointerSegments } from '../../../../../../foundations/utils/paths/getCachedPointerSegments';

/**
 * Read the cached syntax of a node's ordinary physical address.
 * @param node - Live occurrence; the caller handles virtual and detached reads.
 * @returns Decoded pointer segments shared by node reads.
 */
export const readLoadSegments = <Self extends FieldNodeRecord<Self>>(node: Self) =>
  getCachedPointerSegments(node.runtime, node.path);
