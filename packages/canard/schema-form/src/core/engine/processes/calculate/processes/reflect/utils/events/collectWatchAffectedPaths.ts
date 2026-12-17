import type { Optional } from '@aileron/declare';

import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, Publication } from '../../../../../../structures/record';

/**
 * Collect the paths a watcher can observe changing at the edge: changed values, entries, exits and moves.
 * @param context - Edge facts: entered, departed and moved records and changed sources
 * @returns Paths to look up in the watch index, or nothing when no record watches
 */
export function collectWatchAffectedPaths<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
): Optional<Set<string>> {
  const runtime = context.root.runtime;
  if (!runtime.deliveryWatchIndex?.allNodes.size) return undefined;
  const paths = runtime.deliveryAffectedPaths ?? new Set<string>();
  for (const node of context.enteredNodes) paths.add(node.path);
  for (const node of context.exitedNodes)
    paths.add(node.__deliveryPreviousPath__ ?? node.path);
  for (const change of context.pathChanges) {
    paths.add(change.previous);
    paths.add(change.current);
  }
  // A deleted ancestor's chain was already covered by the surviving descendant.
  for (const path of paths) {
    let ancestor = path;
    while (ancestor) {
      ancestor = resolvePointer(ancestor, $.Parent);
      if (!context.changedSource.has(ancestor)) paths.delete(ancestor);
    }
  }
  return paths;
}
