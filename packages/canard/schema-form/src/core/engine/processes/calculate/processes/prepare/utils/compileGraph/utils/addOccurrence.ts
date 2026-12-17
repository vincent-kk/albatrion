import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../../structures/graph/types/graph';

/**
 * Append one occurrence to a graph with every column at its neutral value: its own slot, no default, formula, flag,
 * gate, template, twin or group; an object occurrence gets an empty child list and name index.
 * @param graph - The graph being compiled; grows by one occurrence.
 * @param kind - Occurrence kind (OBJECT, LEAF, ARRAY, FLAG, CONTEXT or CELL in the compiled scope).
 * @param pointer - Address of the occurrence: its field's address for a flag, '' for the context.
 * @param key - Property name under the parent ('' for the root, '@' for the context).
 * @param parent - Parent occurrence, -1 for the root, a flag and the context.
 * @param depth - Nesting depth within the form.
 * @returns The new occurrence id.
 */
export function addOccurrence(graph: Graph, kind: number, pointer: string, key: string, parent: number, depth: number): number {
  const id = graph.count++;
  graph.slot.push(id); graph.pointer.push(pointer); graph.key.push(key); graph.kind.push(kind); graph.parent.push(parent); graph.depth.push(depth);
  graph.children.push([]); graph.childByKey.push(kind === OBJECT ? new Map() : null);
  graph.defaults.push(undefined); graph.groupDefault.push(null); graph.flagOf.push(-1); graph.owner.push(-1); graph.ownGate.push(-1);
  graph.branchGates.push(null); graph.gated.push([]); graph.template.push(null); graph.accept.push(0);
  graph.ntype.push(-1); graph.unset.push(undefined); graph.twinsBefore.push(null); graph.twinsAfter.push(null); graph.members.push(null);
  graph.groups.push([]); graph.inactiveValue.push(undefined); graph.hasInactiveValue.push(false); graph.formula.push(null);
  graph.reads.push([]); graph.prefix.push(null); graph.memberGroups.push([]); graph.position.push(null);
  return id;
}
