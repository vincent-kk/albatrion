import type { LayoutRelationOwner } from './layoutRelation';

/** A relation lives only as long as the operation keeps its checkpoint owner. */
const relations = new WeakMap<object, LayoutRelationOwner>();

/**
 * Obtain the working relation for a Solve and its discovery layouts.
 * @param owner - Mounted checkpoint identity, absent on a fully marked cold Solve
 * @returns The relation holder shared by successive projected layouts
 */
export function openLayoutRelation(owner: object | undefined): LayoutRelationOwner {
  if (owner === undefined) return {};
  const previous = relations.get(owner);
  if (previous) return previous;
  const opened: LayoutRelationOwner = {};
  relations.set(owner, opened);
  return opened;
}
