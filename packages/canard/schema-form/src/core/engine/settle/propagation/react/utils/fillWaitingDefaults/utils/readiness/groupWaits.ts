import type { FillState } from '../../types/fillState';
import { pushByRank } from '../../../../../utils/queue/pushByRank';

/**
 * Groups the waiting relation into its strongly connected parts and reads readiness from the group graph, once per
 * growth of P. Tarjan completes a group after every group it reaches, so a group's active direct successors are known
 * when it completes; candidates of a group with none are pushed as ready.
 * @param state - A fill state whose relation and candidate flags are built and whose group columns are empty;
 * `group`, `memberAt`, `memberEnd`, `predecessorGroups`, `has`, `active`, `count` and `ready` are filled.
 * @param edges - For each position, the positions it waits on.
 */
export function groupWaits(state: FillState, edges: readonly (readonly number[])[]) {
  const { group, memberAt, memberEnd, predecessorGroups, has, active, count, candidate } = state;
  const edgeCount = edges.length;
  const index = new Int32Array(edgeCount).fill(-1);
  const low = new Int32Array(edgeCount);
  const onStack = new Uint8Array(edgeCount);
  const listedBy = new Int32Array(edgeCount).fill(-1);
  const stack: number[] = [];
  let counter = 0;
  let groups = 0;
  let filled = 0;
  const strong = (position: number) => {
    index[position] = low[position] = counter++;
    stack.push(position);
    onStack[position] = 1;
    for (const successor of edges[position]) {
      if (index[successor] < 0) {
        strong(successor);
        low[position] = Math.min(low[position], low[successor]);
      } else if (onStack[successor]) low[position] = Math.min(low[position], index[successor]);
    }
    if (low[position] !== index[position]) return;
    const groupIndex = groups++;
    const first = filled;
    let stackedPosition: number;
    do {
      stackedPosition = stack.pop()!;
      onStack[stackedPosition] = 0;
      group[stackedPosition] = groupIndex;
      memberAt[filled++] = stackedPosition;
      if (candidate[stackedPosition]) has[groupIndex]++;
    } while (stackedPosition !== position);
    memberEnd[groupIndex] = filled;
    predecessorGroups.push(undefined);
    for (let innerIndex = first; innerIndex < filled; innerIndex++)
      for (const successor of edges[memberAt[innerIndex]]) {
        const successorGroup = group[successor];
        if (successorGroup === groupIndex || listedBy[successorGroup] === groupIndex) continue;
        listedBy[successorGroup] = groupIndex;
        (predecessorGroups[successorGroup] ??= []).push(groupIndex);
        if (active[successorGroup]) count[groupIndex]++;
      }
    active[groupIndex] = has[groupIndex] > 0 || count[groupIndex] > 0 ? 1 : 0;
    if (count[groupIndex] === 0)
      for (let innerIndex = first; innerIndex < filled; innerIndex++) if (candidate[memberAt[innerIndex]]) pushByRank(state.ready, state.order, memberAt[innerIndex]);
  };
  for (let innerIndex = 0; innerIndex < edgeCount; innerIndex++) if (index[innerIndex] < 0) strong(innerIndex);
}
