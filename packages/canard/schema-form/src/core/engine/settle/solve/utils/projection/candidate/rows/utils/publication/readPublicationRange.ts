import type { InstanceId } from '../../../../../../../types/address';
import type { PublicationNode } from './PublicationNode';
import { publicationSize } from './publicationSize';

/**
 * Enumerate the requested leaves in their published order.
 * @param node - Root of a sealed publication
 * @param from - Inclusive rank of the requested interval
 * @param until - Exclusive rank of the requested interval
 * @returns Leaves in exactly that interval.
 */
export function* readPublicationRange(node: PublicationNode | undefined, from: number, until: number): Generator<InstanceId> {
  if (node === undefined || from >= until) return;
  if (typeof node === 'number') { yield node; return; }
  const middle = publicationSize(node.left);
  if (from < middle) yield* readPublicationRange(node.left, from, Math.min(middle, until));
  if (until > middle) yield* readPublicationRange(node.right, Math.max(0, from - middle), until - middle);
}
