import type { Form } from '../../../types/form';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { installAt } from '../../../utils/install/installAt';
import { readAccepted } from '../../../utils/readings/readAccepted';
import { compareMergeOrder } from '../compareMergeOrder';
import { readDefault } from '../readDefault';
import { solveAgain } from '../solveAgain';
import { collectGateStart } from './utils/collectGateStart';
import { linkWaits } from './utils/linkWaits';
import { reachMembers } from './utils/reachMembers';
import { selectReadyDefault } from './utils/selectReadyDefault';
import {
  CHECK_FILL,
  checkCandidacy,
  checkContraction,
} from './debug/fillRuleCheck';

/**
 * Fills defaults one at a time by the waiting relation (MODEL lines 245-253). P is the appeared, unmarked fields with
 * a default (live or not); a candidate is a live member of P with an empty place. p waits on q in P when q is
 * reached from p's liveness gates through reads (a container read reaches every descendant), formulas and the
 * liveness gates of everything reached. Groups are the strongly connected parts; a candidate is ready when no other
 * group reachable from its group holds a candidate. The first ready one by merge order is marked, written and
 * solved, and the relation is updated.
 * Marks each filled field in `markedAt` and installs its default, both journaled; adds a filled slot to
 * `protectedSlots` during a load; no write is made when automatic writes are off.
 * @param form - The mounted form; its appeared fields, stored values and liveness are read.
 * @param op - The current operation counter; only fields that appeared and were not marked in it are in P.
 * @param propagate - The Solve step run after each written default.
 * @throws "unsupported: no ready default candidate" via refuseUnsupported when every candidate waits on another;
 * BudgetError when a Solve after a default exhausts a loop.
 */
export function fillWaitingDefaults(
  form: Form,
  op: number,
  propagate: (form: Form) => void,
) {
  const appeared = form.appeared;
  if (appeared.length === 0) return;
  const pending: number[] = [];
  const index = new Map<number, number>();
  let taken = 0;
  // `direct` and `into` hold the waiting edges and are kept across fills; `inP` is rebuilt only when P grows.
  const inP = new Set<number>();
  const direct = new Map<number, number[]>();
  const into = new Map<number, Set<number>>();
  for (;;) {
    let grew = false;
    for (; taken < appeared.length; taken++) {
      const id = appeared[taken];
      const T0 = form.tmpl[id];
      if (
        (T0.defaults[form.local[id]] !== undefined ||
          T0.groupDefault[form.local[id]] !== null) &&
        !index.has(id)
      )
        (index.set(id, pending.push(id) - 1), (grew = true));
    }
    const P = pending.filter(
      (id) => form.markedAt[id] !== op && form.appearedAt[id] === op,
    );
    if (grew) {
      inP.clear();
      for (const id of P) inP.add(id);
      direct.clear();
      into.clear();
      for (const p of P)
        linkWaits(
          direct,
          into,
          p,
          reachMembers(form, inP, collectGateStart(form, p, true), p),
        );
    }
    const at = new Map<number, number>();
    for (let i = 0; i < P.length; i++) at.set(P[i], i);
    const candidate = P.map(
      (id) =>
        form.live[id] &&
        readDefault(form, id) !== undefined &&
        readAccepted(form, id, form.stored[form.slot[id]]) === undefined,
    );
    if (!candidate.includes(true)) return;
    const edges: number[][] = P.map((p) =>
      direct.get(p)!.map((q) => at.get(q)!),
    );
    const pick = selectReadyDefault(form, P, candidate, edges);
    if (pick < 0) refuseUnsupported('no ready default candidate');
    if (form.instrument)
      for (let v = 0; v < P.length; v++)
        if (
          candidate[v] &&
          v !== pick &&
          compareMergeOrder(form, P[v], P[pick]) < 0
        )
          form.instrument.waited++;
    const id = P[pick];
    form.journal.push(form.markedAt, id, form.markedAt[id]);
    form.markedAt[id] = op;
    // The marked field leaves P; each edge into it is replaced by the members first met through it.
    inP.delete(id);
    const through = reachMembers(
      form,
      inP,
      collectGateStart(form, id, false),
      id,
    );
    for (const p of into.get(id) ?? []) {
      if (!inP.has(p)) continue;
      const next = direct.get(p)!.filter((q) => q !== id);
      for (const r of through) if (r !== p && !next.includes(r)) next.push(r);
      linkWaits(direct, into, p, next);
    }
    into.delete(id);
    direct.delete(id);
    const r0 = CHECK_FILL
      ? checkContraction(form, P, pick, edges, direct, at)
      : null;
    if (form.manual) continue;
    form.revision++;
    if (
      form.instrument &&
      form.tmpl[id].groupDefault[form.local[id]] !== null &&
      readDefault(form, id) !== form.tmpl[id].defaults[form.local[id]]
    )
      form.instrument.groupDefaults++;
    installAt(form, id, readDefault(form, id), false);
    if (
      form.loading &&
      readAccepted(form, id, form.stored[form.slot[id]]) !== undefined
    )
      form.protectedSlots.add(form.slot[id]);
    solveAgain(form, propagate);
    if (r0)
      checkCandidacy(
        form,
        P,
        pick,
        candidate,
        r0,
        (x) =>
          form.live[x] &&
          readDefault(form, x) !== undefined &&
          readAccepted(form, x, form.stored[form.slot[x]]) === undefined,
      );
  }
}
