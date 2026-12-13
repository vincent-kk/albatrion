import { getChildPointer, readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { SolveJournalDraft } from '../../types/projectionState';

/** One pointer prefix of the journal's pointers. */
export interface JournalNode {
  /** Canonical pointer of the prefix. */
  readonly pointer: string;
  /** Number of segments in `pointer`. */
  readonly depth: number;
  /** Whether the journal names this pointer itself, not only a pointer below it. */
  isNamed: boolean;
  /** Longer prefixes by their next formatted segment. */
  readonly children: Map<string, JournalNode>;
}

/**
 * Index the pointers the journal names (`computed` and `registerTargets`) by prefix, so that the
 * view routes to a named occurrence from the root by one lookup per segment.
 * @param journal - The running Solve's journal
 * @returns The node of the root pointer
 */
export function indexJournal(journal: SolveJournalDraft): JournalNode {
  const root: JournalNode = { pointer: '', depth: 0, isNamed: false, children: new Map() };
  for (const named of [journal.computed, journal.registerTargets])
    for (const pointer of named) {
      let node: JournalNode | undefined = root;
      while (node && node.pointer !== pointer) {
        const childPointer = getChildPointer(pointer, node.pointer);
        const segment = childPointer === undefined ? undefined : readFormattedPointerSegment(childPointer, node.depth);
        if (childPointer === undefined || segment === undefined) node = undefined;
        else {
          let child = node.children.get(segment);
          if (!child)
            node.children.set(segment, (child = {
              pointer: childPointer,
              depth: node.depth + 1,
              isNamed: false,
              children: new Map(),
            }));
          node = child;
        }
      }
      if (node) node.isNamed = true;
    }
  return root;
}
