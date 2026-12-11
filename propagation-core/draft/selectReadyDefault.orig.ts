import type { Form } from '../../../../types/form';
import { compareMergeOrder } from '../../compareMergeOrder';

/**
 * The ready default candidate to fill next: groups are the strongly connected parts of the waiting relation over P
 * (Tarjan completes a group after every group it reaches, so readiness is known when a group completes); a candidate
 * is ready when no other group it reaches holds a candidate; the first ready one by merge order is selected.
 * @param form - The mounted form; read for the merge order.
 * @param P - The fields of P, in their pending order.
 * @param candidate - For each position of P, whether that field is live with a default and an empty place.
 * @param edges - For each position of P, the positions it waits on.
 * @returns The position in P of the selected candidate, or -1 when every candidate waits on another.
 */
export function selectReadyDefault(
  form: Form,
  P: number[],
  candidate: boolean[],
  edges: number[][],
): number {
  const n = P.length;
  const order = new Int32Array(n).fill(-1);
  const low = new Int32Array(n);
  const group = new Int32Array(n).fill(-1);
  const onStack = new Uint8Array(n);
  const stack: number[] = [];
  const hasCandidate: boolean[] = [];
  const reachesCandidate: boolean[] = [];
  let counter = 0;
  const strong = (v: number) => {
    order[v] = low[v] = counter++;
    stack.push(v);
    onStack[v] = 1;
    for (const w of edges[v]) {
      if (order[w] < 0) {
        strong(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (onStack[w]) low[v] = Math.min(low[v], order[w]);
    }
    if (low[v] !== order[v]) return;
    const g = hasCandidate.length;
    const members: number[] = [];
    let w: number;
    do {
      w = stack.pop()!;
      onStack[w] = 0;
      group[w] = g;
      members.push(w);
    } while (w !== v);
    let has = false;
    let reaches = false;
    for (const x of members) {
      if (candidate[x]) has = true;
      for (const y of edges[x])
        if (
          group[y] !== g &&
          (hasCandidate[group[y]] || reachesCandidate[group[y]])
        )
          reaches = true;
    }
    hasCandidate.push(has);
    reachesCandidate.push(reaches);
  };
  for (let v = 0; v < n; v++) if (order[v] < 0) strong(v);
  let pick = -1;
  for (let v = 0; v < n; v++) {
    if (!candidate[v] || reachesCandidate[group[v]]) continue;
    if (pick < 0 || compareMergeOrder(form, P[v], P[pick]) < 0) pick = v;
  }
  return pick;
}
