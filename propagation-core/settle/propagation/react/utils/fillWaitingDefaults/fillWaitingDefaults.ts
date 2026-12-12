import { EMPTY_LIST } from '../../../constants/empty';
import type { Form } from '../../../types/form';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { compareMergeOrder } from '../compareMergeOrder';
import type { FillState } from './types/fillState';
import { buildFillState } from './utils/buildFillState';
import { collectWaiting } from './utils/collectWaiting';
import { readCandidacy } from './utils/readCandidacy';
import { popReadyDefault } from './utils/readiness/popReadyDefault';
import { setCandidate } from './utils/readiness/setCandidate';
import { removeFilled } from './utils/removeFilled';
import { writeDefault } from './utils/writeDefault';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Fills defaults one at a time by the waiting relation (MODEL lines 245-253). P is the appeared, unmarked fields with
 * a default (live or not); a candidate is a live member of P with an empty place. p waits on q in P when q is
 * reached from p's liveness gates through reads (a container read reaches every descendant), formulas and the
 * liveness gates of everything reached. Groups are the strongly connected parts; a candidate is ready when no other
 * group reachable from its group holds a candidate. The first ready one by merge order is marked, written and
 * solved. The relation, groups and readiness are built when P grows; a fill removes its field by contraction and
 * recomputes candidacy for that field's transitive predecessors only (`FillState`).
 * Marks each filled field in `markedAt` (journaled) and writes its default (`writeDefault`); no write is made when
 * automatic writes are off.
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
  const index = new Set<number>();
  let taken = 0;
  let state: FillState | null = null;
  let waiting: readonly number[] = EMPTY_LIST;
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
        (index.add(id), pending.push(id), (grew = true));
    }
    if (grew)
      state = buildFillState(
        form,
        pending.filter(
          (id) => form.markedAt[id] !== op && form.appearedAt[id] === op,
        ),
      );
    else if (state !== null)
      for (const v of waiting)
        setCandidate(state, v, readCandidacy(form, state.fields[v]));
    if (state === null || state.candidates === 0) return;
    const pick = popReadyDefault(state);
    if (pick < 0) refuseUnsupported('no ready default candidate');
    const { fields, candidate } = state;
    if (form.instrument)
      for (let v = 0; v < fields.length; v++)
        if (
          candidate[v] &&
          v !== pick &&
          compareMergeOrder(form, fields[v], fields[pick]) < 0
        )
          form.instrument.waited++;
    const id = fields[pick];
    journalWrite(form, form.markedAt, id, form.markedAt[id]);
    form.markedAt[id] = op;
    waiting = collectWaiting(state, id);
    removeFilled(form, state, pick);
    if (form.manual) continue;
    writeDefault(form, id, propagate);
  }
}
