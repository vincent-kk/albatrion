import {
  ARRAY,
  GATE,
  SELECTION,
} from '../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../structures/graph/utils/isField';
import type { State } from '../../../../structures/state/types/state';
import { copyOccurrence } from '../snapshot/copyOccurrence';
import { journalWrite } from '../journal/journalWrite';
import { toggleReader } from '../readers/toggleReader';
import { readExternalTargets } from './readExternalTargets';

/**
 * End an item instance and the instances nested in it: each occurrence becomes not live and not solved, and its
 * external-reader registrations are removed. It leaves with its sources. The range is freed at the
 * operation's commit. A rule that threw is no longer pending and a presentation
 * rule no longer waits, because the row that takes its number is another one.
 *
 * @param state - the mounted form; appends to `retiredNow` and journals each liveness, solved and reader change.
 * @param item - an item root occurrence id; the caller removes it from its array's list.
 * @param property - Whether this region shares its root with an enclosing template.
 */
export function retireItem(state: State, item: number, property = false) {
  const map = state.instanceMap[item];
  const template = state.template[item];
  if (!property || template.count > 1)
    state.retiredNow.push([template, map[property ? 1 : 0]]);
  for (
    let templateOccurrence = 0;
    templateOccurrence < template.count;
    templateOccurrence++
  ) {
    const id = map[templateOccurrence];
    if (state.instanceMap[id] !== map) {
      retireItem(state, id, true);
      continue;
    }
    if (state.kind[id] === ARRAY) {
      for (const sub of state.items[id]!) retireItem(state, sub);
      state.work.overlong.delete(id);
    }
    if (state.work.arrivals.size > 0) noteLayout(state, id);
    journalWrite(state, 'live', id);
    journalWrite(state, 'solved', id);
    if (state.live[id] && isField(state.kind[id])) state.liveCount--;
    state.live[id] = false;
    state.solved[id] = undefined;
    // The ended row is no address of the form, so nothing that read it is asked again.
    copyOccurrence(state, id);
    state.staleOccurrences.delete(id);
    state.work.coveredEntries.delete(id);
    state.pending.delete(id);
    state.work.flagQueue.delete(id);
    if (
      template.formula[templateOccurrence] ||
      template.kind[templateOccurrence] === SELECTION
    )
      for (const readOccurrence of template.reads[templateOccurrence])
        if (readOccurrence >= template.count)
          for (const target of readExternalTargets(state, map[readOccurrence]))
            toggleReader(state, target, id, false);
  }
}
/** Keep what an ending row showed and decided: a row that takes its place is first read through it. */
function noteLayout(state: State, id: number): void {
  const kind = state.kind[id];
  if (kind === SELECTION || kind === GATE)
    state.work.retired.set(id, state.solved[id]);
  else if (isField(kind)) state.work.retired.set(id, state.live[id]);
}
