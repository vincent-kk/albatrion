import type { Equation } from '../../../../types/equation';
import type { LayoutPartition } from './layoutRelation';
import { inducedComponents } from './inducedComponents';
import { reachablePieces } from './reachablePieces';

/**
 * Merge pieces only where an inserted edge closes a path in the installed relation.
 * @param previous - Earlier relation whose surviving edges alone cannot merge pieces
 * @param equations - Current occurrences used to align predecessor identities
 * @param edges - Installed new reader-to-writer edges
 * @param pieces - Surviving and locally split components from the earlier layout
 * @returns Complete partition of current members
 */
export function mergeLayoutComponents(
  previous: LayoutPartition,
  equations: readonly Equation[],
  edges: readonly (readonly number[])[],
  pieces: readonly number[][],
): readonly number[][] {
  const prior = new Map(previous.equations.map(({ rule }, ordinal) => [rule.key, ordinal]));
  const byMember: number[] = [];
  for (const [piece, members] of pieces.entries())
    for (const member of members) byMember[member] = piece;
  const forward = pieces.map(() => new Set<number>());
  const backward = pieces.map(() => new Set<number>());
  const insertions: [number, number][] = [];
  for (const [reader, row] of edges.entries()) {
    const target = byMember[reader];
    const oldReader = prior.get(equations[reader].rule.key);
    for (const writer of row) {
      const source = byMember[writer];
      if (target === source) continue;
      forward[target].add(source);
      backward[source].add(target);
      const oldWriter = prior.get(equations[writer].rule.key);
      if (oldReader === undefined || oldWriter === undefined ||
        !previous.edges[oldReader].includes(oldWriter))
        insertions.push([target, source]);
    }
  }
  const candidates = new Set<number>();
  for (const [reader, writer] of insertions) {
    const downstream = reachablePieces(writer, forward);
    if (!downstream.has(reader)) continue;
    const upstream = reachablePieces(reader, backward);
    for (const piece of downstream)
      if (upstream.has(piece)) candidates.add(piece);
  }
  if (candidates.size === 0) return pieces;
  return [
    ...pieces.filter((_, piece) => !candidates.has(piece)),
    ...inducedComponents([...candidates], forward).map((parts) =>
      parts.flatMap((piece) => pieces[piece]).sort((left, right) => left - right),
    ),
  ];
}
