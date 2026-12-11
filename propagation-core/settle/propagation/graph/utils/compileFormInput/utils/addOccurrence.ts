import { OBJECT } from '../../../../constants/occurrenceKinds';
import type { Graph } from '../../../../types/graph';

/**
 * Append one occurrence to a graph with every column at its neutral value: its own slot, no default, formula, flag,
 * gate, template, twin or group; an object occurrence gets an empty child list and name index.
 * @param g - The graph being compiled; grows by one occurrence.
 * @param kind - Occurrence kind (OBJECT, LEAF, FLAG or CONTEXT in the compiled scope).
 * @param pointer - Address of the occurrence: its field's address for a flag, '' for the context.
 * @param key - Property name under the parent ('' for the root, '@' for the context).
 * @param parent - Parent occurrence, -1 for the root, a flag and the context.
 * @param depth - Nesting depth within the form.
 * @returns The new occurrence id.
 */
export function addOccurrence(g: Graph, kind: number, pointer: string, key: string, parent: number, depth: number): number {
  const id = g.count++;
  g.slot.push(id); g.pointer.push(pointer); g.key.push(key); g.kind.push(kind); g.parent.push(parent); g.depth.push(depth);
  g.children.push([]); g.childByKey.push(kind === OBJECT ? new Map() : null);
  g.defaults.push(undefined); g.groupDefault.push(null); g.flagOf.push(-1); g.owner.push(-1); g.ownGate.push(-1);
  g.branchGates.push(null); g.gated.push([]); g.template.push(null); g.inject.push(null); g.accept.push(0);
  g.ntype.push(-1); g.unset.push(undefined); g.twinsBefore.push(null); g.twinsAfter.push(null); g.members.push(null);
  g.groups.push([]); g.inactiveValue.push(undefined); g.hasInactiveValue.push(false); g.formula.push(null);
  g.reads.push([]); g.prefix.push(null); g.memberGroups.push([]);
  if (depth > g.maxDepth) g.maxDepth = depth;
  return id;
}
