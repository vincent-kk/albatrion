import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { State } from '../../../../../structures/state/types/state';
import { refuseUnsupported } from '../../../utils/errors/refuseUnsupported';
import { countWaitingPrecedence } from './utils/countWaitingPrecedence';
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
 * @param state - The mounted state; its appeared fields, stored values and liveness are read.
 * @param op - The current operation counter; only fields that appeared and were not marked in it are in P.
 * @param propagate - The Solve step run after each written default.
 * @throws "unsupported: no ready default candidate" via refuseUnsupported when every candidate waits on another;
 * BudgetError when a Solve after a default exhausts a loop.
 */
export function fillWaitingDefaults(
  state: State,
  op: number,
  propagate: (state: State) => void,
) {
  const appeared = state.appeared;
  if (appeared.length === 0) return;
  const pending: number[] = [];
  const index = new Set<number>();
  let taken = 0;
  let fillState: FillState | null = null;
  let builtAt = -1;
  let waiting: readonly number[] = EMPTY_LIST;
  for (;;) {
    let grew = false;
    for (; taken < appeared.length; taken++) {
      const id = appeared[taken];
      if (!index.has(id))
        (index.add(id), pending.push(id), (grew = true));
    }
    if (grew || (state.selectionTopoAt ?? -1) > builtAt) {
      builtAt = state.revision;
      fillState = buildFillState(
        state,
        pending.filter(
          (id) => state.markedAt[id] !== op && state.appearedAt[id] === op,
        ),
      );
    } else if (fillState !== null)
      for (const waitingField of waiting)
        setCandidate(fillState, waitingField, readCandidacy(state, fillState.fields[waitingField]));
    if (fillState === null || fillState.candidates === 0) return;
    const pick = popReadyDefault(fillState);
    if (pick < 0) refuseUnsupported('no ready default candidate');
    const { fields } = fillState;
    if (state.instrument)
      countWaitingPrecedence(state, fillState, pick, state.instrument);
    const id = fields[pick];
    journalWrite(state, state.markedAt, id, state.markedAt[id]);
    state.markedAt[id] = op;
    waiting = collectWaiting(fillState, id);
    removeFilled(state, fillState, pick);
    if (state.manual) continue;
    writeDefault(state, id, propagate);
    if (state.recursiveInputRefusal) return;
  }
}
