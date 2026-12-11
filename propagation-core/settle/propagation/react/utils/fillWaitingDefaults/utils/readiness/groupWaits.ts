import type { FillState } from '../../types/fillState';
import { pushByRank } from '../../../../../utils/queue/pushByRank';

/**
 * Groups the waiting relation into its strongly connected parts and reads readiness from the group graph, once per
 * growth of P. Tarjan completes a group after every group it reaches, so a group's active direct successors are known
 * when it completes; candidates of a group with none are pushed as ready.
 * @param state - A fill state whose relation and candidate flags are built and whose group columns are empty;
 * `group`, `memberAt`, `memberEnd`, `pred`, `has`, `active`, `count` and `ready` are filled.
 * @param edges - For each position, the positions it waits on.
 */
export function groupWaits(state: FillState, edges: readonly (readonly number[])[]) {
  const { group, memberAt, memberEnd, pred, has, active, count, candidate } = state;
  const n = edges.length;
  const index = new Int32Array(n).fill(-1);
  const low = new Int32Array(n);
  const onStack = new Uint8Array(n);
  const listedBy = new Int32Array(n).fill(-1);
  const stack: number[] = [];
  let counter = 0;
  let groups = 0;
  let filled = 0;
  const strong = (v: number) => {
    index[v] = low[v] = counter++;
    stack.push(v);
    onStack[v] = 1;
    for (const w of edges[v]) {
      if (index[w] < 0) {
        strong(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
    }
    if (low[v] !== index[v]) return;
    const g = groups++;
    const first = filled;
    let w: number;
    do {
      w = stack.pop()!;
      onStack[w] = 0;
      group[w] = g;
      memberAt[filled++] = w;
      if (candidate[w]) has[g]++;
    } while (w !== v);
    memberEnd[g] = filled;
    pred.push(undefined);
    for (let k = first; k < filled; k++)
      for (const y of edges[memberAt[k]]) {
        const h = group[y];
        if (h === g || listedBy[h] === g) continue;
        listedBy[h] = g;
        (pred[h] ??= []).push(g);
        if (active[h]) count[g]++;
      }
    active[g] = has[g] > 0 || count[g] > 0 ? 1 : 0;
    if (count[g] === 0)
      for (let k = first; k < filled; k++) if (candidate[memberAt[k]]) pushByRank(state.ready, state.order, memberAt[k]);
  };
  for (let v = 0; v < n; v++) if (index[v] < 0) strong(v);
}
