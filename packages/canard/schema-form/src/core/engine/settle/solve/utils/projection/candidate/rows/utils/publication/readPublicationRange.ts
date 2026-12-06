import type { InstanceId } from '../../../../../../../types/address';
import type { PublicationNode } from './PublicationNode';
import { publicationSize } from './publicationSize';

/**
 * Enumerate the requested leaves in their published order.
 * One loop over an explicit stack keeps a single generator, so reading k leaves costs
 * O(k + height) steps rather than one delegated generator resumption per tree level.
 * @param node - Root of a sealed publication
 * @param from - Inclusive rank of the requested interval
 * @param until - Exclusive rank of the requested interval
 * @returns Leaves in exactly that interval.
 */
export function* readPublicationRange(node: PublicationNode | undefined, from: number, until: number): Generator<InstanceId> {
  const nodes = [node];
  const starts = [from];
  const ends = [until];
  for (let top = 0; top >= 0;) {
    const current = nodes[top];
    const start = starts[top];
    const end = ends[top];
    top -= 1;
    if (current === undefined || start >= end) continue;
    if (typeof current === 'number') { yield current; continue; }
    const middle = publicationSize(current.left);
    if (end > middle) {
      top += 1;
      nodes[top] = current.right;
      starts[top] = Math.max(0, start - middle);
      ends[top] = end - middle;
    }
    if (start < middle) {
      top += 1;
      nodes[top] = current.left;
      starts[top] = start;
      ends[top] = Math.min(middle, end);
    }
  }
}
