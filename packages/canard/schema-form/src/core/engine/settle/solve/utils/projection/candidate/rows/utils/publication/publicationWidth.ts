import type { PublicationNode } from './PublicationNode';

/** @param node - An occupied or empty publication subtree. @returns Its number of positions, holes included. */
export function publicationWidth(node: PublicationNode | undefined): number {
  return node === undefined ? 0 : typeof node === 'number' ? 1 : 'gap' in node ? node.gap : node.width;
}
