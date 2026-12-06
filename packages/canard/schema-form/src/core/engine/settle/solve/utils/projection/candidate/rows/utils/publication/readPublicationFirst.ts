import type { InstanceId } from '../../../../../../../types/address';
import type { PublicationNode } from './PublicationNode';

/** @param node - A publication subtree. @returns Its first lifetime, absent when it holds only holes. */
export function readPublicationFirst(node: PublicationNode | undefined): InstanceId | undefined {
  return node === undefined || typeof node === 'number' ? node : 'gap' in node ? undefined : node.first;
}
