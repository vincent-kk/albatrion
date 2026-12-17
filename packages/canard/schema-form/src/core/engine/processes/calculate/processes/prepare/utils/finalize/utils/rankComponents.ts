import type { Graph } from '../../../../../structures/graph/types/graph';
import { placeComponent } from './rankComponents/utils/placeComponent';
import { recordLoop } from './rankComponents/utils/recordLoop';

/**
 * Ranks the occurrences of `graph` by the strongly connected components of the ranking relation (MODEL 212, 222, "Order of
 * evaluation and loops"): Tarjan's algorithm in id order, so an acyclic graph keeps its ranks; a component is ranked
 * after every component it reads, a loop's members share its rank, and each loop is recorded.
 * @param graph - A graph whose `produced` column is set; its `rank` and `loopOf` columns are replaced and `loops` grows.
 * @param late - Per occurrence, whether it is ranked after the enclosed regions; all false on entry, set per member.
 * @param deps - Dependencies of an occurrence of `graph` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `graph` takes part in the ranking relation.
 * @throws "unsupported: loop through a flag or container ..." via `recordLoop`.
 */
export function rankComponents(
  graph: Graph,
  late: boolean[],
  deps: (id: number) => number[],
  isNode: (occurrence: number) => boolean,
): void {
  graph.rank = new Array(graph.count).fill(-1);
  graph.loopOf = new Array(graph.count).fill(-1);
  const index = new Int32Array(graph.count).fill(-1);
  const low = new Int32Array(graph.count);
  const onStack = new Uint8Array(graph.count);
  const stack: number[] = [];
  let counter = 0;
  let next = 0;
  const strong = (id: number) => {
    index[id] = low[id] = counter++;
    stack.push(id);
    onStack[id] = 1;
    let self = false;
    for (const dependency of deps(id)) {
      if (!isNode(dependency)) continue;
      if (dependency === id) self = true;
      if (index[dependency] < 0) {
        strong(dependency);
        low[id] = Math.min(low[id], low[dependency]);
      } else if (onStack[dependency]) low[id] = Math.min(low[id], index[dependency]);
    }
    if (low[id] !== index[id]) return;
    const members: number[] = [];
    let stackedMember: number;
    do {
      stackedMember = stack.pop()!;
      onStack[stackedMember] = 0;
      members.push(stackedMember);
    } while (stackedMember !== id);
    placeComponent(graph, members, next++, late, deps, isNode);
    if (members.length === 1 && !self) return;
    recordLoop(graph, members);
  };
  for (let id = 0; id < graph.count; id++)
    if (isNode(id) && index[id] < 0) strong(id);
}
