import { SUPPLIED_RECURSIVE_DEPTH } from '../../../../constants/suppliedRecursiveDepth';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import type { ReactionPath } from '../../../../../../structures/state/types/reactionLineage';

/** A bounded list and its first omitted position. */
type Prefix = { value: unknown; refused?: ReactionPath };

/** Bound declared list positions, leaving a terminal or undeclared tail unchanged. */
export function boundList(bound: (graph: Graph, local: number, depth: number, value: unknown) => Prefix, graph: Graph, local: number, depth: number, value: readonly unknown[]): Prefix {
  let bounded: unknown[] | undefined;
  let refused: ReactionPath | undefined;
  for (let position = 0; position < value.length; position++) {
    const item = graph.prefix[local]?.[position] ?? graph.template[local];
    if (!item) continue;
    if (depth === SUPPLIED_RECURSIVE_DEPTH) return { value: value.slice(0, position), refused: [position] };
    const part = bound(item, 0, depth + 1, value[position]);
    if (part.refused === undefined) continue;
    refused ??= [position, ...part.refused];
    bounded ??= value.slice();
    bounded[position] = part.value;
  }
  return { value: bounded ?? value, refused };
}
