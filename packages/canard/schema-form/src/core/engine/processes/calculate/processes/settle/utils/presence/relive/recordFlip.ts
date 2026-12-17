import type { Form } from '../../../../../structures/state/types/form';
import { journalWrite } from '../../journal/journalWrite';

/**
 * Record a field's liveness flip and set its new liveness (MODEL 345, 95: the first flip since the baseline
 * `x₀` records `x₀`'s liveness and joins the flip list the commit rules read).
 * @param form - The mounted form. Journals `live`; stamps `flipOp`; on the first flip since `baselineOp` stamps
 * `baseFlipAt`, records `wasLive` and appends to `flipped`; appends to `solveFlips`; sets `live`.
 * @param id - The field's occurrence id; its liveness differs from `on`.
 * @param on - The field's new liveness.
 */
export function recordFlip(form: Form, id: number, on: boolean) {
  journalWrite(form, form.live, id, form.live[id]);
  form.flipOp[id] = form.operation;
  if (form.baseFlipAt[id] < form.baselineOp) {
    form.baseFlipAt[id] = form.operation;
    form.wasLive[id] = form.live[id];
    form.flipped.push(id);
  }
  form.solveFlips.push(id);
  form.live[id] = on;
}
