import type { Graph } from '../../../../types/graph';
import { placeComponent } from './rankComponents/utils/placeComponent';
import { recordLoop } from './rankComponents/utils/recordLoop';

/**
 * Ranks the occurrences of `g` by the strongly connected components of the ranking relation (MODEL 212, 222, "Order of
 * evaluation and loops"): Tarjan's algorithm in id order, so an acyclic graph keeps its ranks; a component is ranked
 * after every component it reads, a loop's members share its rank, and each loop is recorded.
 * @param g - A graph whose `produced` column is set; its `rank` and `loopOf` columns are replaced and `loops` grows.
 * @param late - Per occurrence, whether it is ranked after the enclosed regions; all false on entry, set per member.
 * @param deps - Dependencies of an occurrence of `g` (see `collectDependencies`).
 * @param isNode - Whether an occurrence of `g` takes part in the ranking relation.
 * @throws "unsupported: loop through a flag or container ..." via `recordLoop`.
 */
export function rankComponents(
  g: Graph,
  late: boolean[],
  deps: (id: number) => number[],
  isNode: (r: number) => boolean,
): void {
  g.rank = new Array(g.count).fill(-1);
  g.loopOf = new Array(g.count).fill(-1);
  const index = new Int32Array(g.count).fill(-1);
  const low = new Int32Array(g.count);
  const onStack = new Uint8Array(g.count);
  const stack: number[] = [];
  let counter = 0;
  let next = 0;
  const strong = (id: number) => {
    index[id] = low[id] = counter++;
    stack.push(id);
    onStack[id] = 1;
    let self = false;
    for (const r of deps(id)) {
      if (!isNode(r)) continue;
      if (r === id) self = true;
      if (index[r] < 0) {
        strong(r);
        low[id] = Math.min(low[id], low[r]);
      } else if (onStack[r]) low[id] = Math.min(low[id], index[r]);
    }
    if (low[id] !== index[id]) return;
    const members: number[] = [];
    let m: number;
    do {
      m = stack.pop()!;
      onStack[m] = 0;
      members.push(m);
    } while (m !== id);
    placeComponent(g, members, next++, late, deps, isNode);
    if (members.length === 1 && !self) return;
    recordLoop(g, members);
  };
  for (let id = 0; id < g.count; id++)
    if (isNode(id) && index[id] < 0) strong(id);
}
