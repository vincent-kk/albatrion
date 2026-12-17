import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../journal/journalWrite';

/**
 * Record a field's liveness flip and set its new liveness (MODEL 345, 95: the first flip since the baseline
 * `x₀` records `x₀`'s liveness and joins the flip list the commit rules read).
 * @param state - The mounted state. Journals `live`; stamps `flipOp`; on the first flip since `baselineOp` stamps
 * `baseFlipAt`, records `wasLive` and appends to `flipped`; appends to `solveFlips`; sets `live`.
 * @param id - The field's occurrence id; its liveness differs from `on`.
 * @param on - The field's new liveness.
 */
export function recordFlip(state: State, id: number, on: boolean) {
  journalWrite(state, state.live, id, state.live[id]);
  state.flipOp[id] = state.operation;
  if (state.baseFlipAt[id] < state.baselineOp) {
    state.baseFlipAt[id] = state.operation;
    state.wasLive[id] = state.live[id];
    state.flipped.push(id);
  }
  state.solveFlips.push(id);
  state.live[id] = on;
}
