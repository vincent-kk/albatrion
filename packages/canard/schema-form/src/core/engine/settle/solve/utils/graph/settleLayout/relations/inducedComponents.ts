import { stronglyConnected } from '../../stronglyConnected';

/**
 * Solve components only on the provided induced vertex set.
 * @param members - Current ordinals eligible to be repartitioned
 * @param edges - Direct predecessors by current ordinal
 * @returns Sorted original ordinals grouped by their induced SCC
 */
export function inducedComponents(
  members: readonly number[],
  edges: readonly Iterable<number>[],
): number[][] {
  const positions = new Map(members.map((member, index) => [member, index]));
  const subgraph = members.map((member) =>
    Array.from(edges[member], (writer) => positions.get(writer))
      .filter((writer) => writer !== undefined),
  );
  return stronglyConnected(subgraph).map((component) =>
    component.map((ordinal) => members[ordinal]).sort((left, right) => left - right),
  );
}
