import type { FillState } from '../../types/fillState';

/**
 * Pushes a candidate that became ready onto the ready heap, keyed by its merge order.
 * @param state - The fill's state; `ready` grows by one entry.
 * @param v - A candidate's position.
 */
export function pushReady(state: FillState, v: number) {
  const heap = state.ready;
  const order = state.order;
  let at = heap.length;
  heap.push(v);
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (order[heap[up]] <= order[v]) break;
    heap[at] = heap[up];
    at = up;
  }
  heap[at] = v;
}
