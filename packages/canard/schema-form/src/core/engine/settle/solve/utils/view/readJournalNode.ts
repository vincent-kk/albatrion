import { readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { JournalNode } from './indexJournal';

/**
 * Descend the journal index from a node to the node of a pointer at or below it.
 * @param node - A node of the index
 * @param pointer - Canonical pointer at or below the node's pointer
 * @returns The pointer's node, or null when the journal names nothing at or below the pointer
 */
export function readJournalNode(node: JournalNode, pointer: string): JournalNode | null {
  let current = node;
  for (let depth = node.depth; ; depth++) {
    const segment = readFormattedPointerSegment(pointer, depth);
    if (segment === undefined) return current;
    const child = current.children.get(segment);
    if (!child) return null;
    current = child;
  }
}
