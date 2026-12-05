import type { LayoutPartition } from './layoutRelation';
import { inducedComponents } from './inducedComponents';

/**
 * Keep old SCCs except where an internal edge or member disappeared in this layout.
 * @param previous - Prior relation and its exact partition
 * @param currentOrdinals - New ordinals aligned with old occurrences
 * @param edges - Installed predecessor rows in the new layout
 * @returns Pieces before closing paths formed by inserted edges
 */
export function splitLayoutComponents(
  previous: LayoutPartition,
  currentOrdinals: ReadonlyMap<string, number>,
  edges: readonly (readonly number[])[],
): number[][] {
  const aligned = previous.equations.map(({ rule }) => currentOrdinals.get(rule.key));
  const pieces: number[][] = [];
  const assigned = new Set<number>();
  for (const oldMembers of previous.components) {
    const members = oldMembers.map((member) => aligned[member])
      .filter((member) => member !== undefined);
    if (members.length === 0) continue;
    for (const member of members) assigned.add(member);
    const oldSet = new Set(oldMembers);
    const isSplit =
      members.length !== oldMembers.length ||
      oldMembers.some((reader) => {
        const current = aligned[reader];
        return current !== undefined && previous.edges[reader].some((writer) => {
          if (!oldSet.has(writer)) return false;
          const predecessor = aligned[writer];
          return predecessor !== undefined && !edges[current].includes(predecessor);
        });
      });
    if (isSplit) pieces.push(...inducedComponents(members, edges));
    else pieces.push(members.sort((left, right) => left - right));
  }
  for (const ordinal of currentOrdinals.values())
    if (!assigned.has(ordinal)) pieces.push([ordinal]);
  return pieces;
}
