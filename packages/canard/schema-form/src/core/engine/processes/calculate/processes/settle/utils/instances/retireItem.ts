import { UNDO } from '../../constants/journalKinds';
import { ARRAY, SELECTION } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { journalCall } from '../journal/journalCall';
import { readExternalTargets } from './readExternalTargets';

/**
 * End an item instance and the instances nested in it: each occurrence becomes not live and not solved, and its
 * external-reader registrations are removed (MODEL line 86: it leaves with its sources). The range is freed at the
 * operation's commit.
 *
 * @param state - the mounted form; appends to `retiredNow` and journals each liveness, solved and reader change.
 * @param item - an item root occurrence id; the caller removes it from its array's list.
 * @param property - Whether this region shares its root with an enclosing template.
 */
export function retireItem(state: State, item: number, property = false) {
  const map = state.instanceMap[item];
  const template = state.template[item];
  if (state.injections) {
    const previous = state.retiredNow.length;
    journalCall(state, UNDO, () => { state.retiredNow.length = previous; });
  }
  if (!property || template.count > 1) state.retiredNow.push([template, map[property ? 1 : 0]]);
  for (let templateOccurrence = 0; templateOccurrence < template.count; templateOccurrence++) {
    const id = map[templateOccurrence];
    if (state.template[id] !== template) {
      retireItem(state, id, true);
      continue;
    }
    if (state.kind[id] === ARRAY)
      for (const sub of state.items[id]!) retireItem(state, sub);
    journalWrite(state, state.live, id, state.live[id]);
    journalWrite(state, state.solved, id, state.solved[id]);
    state.live[id] = false;
    state.solved[id] = undefined;
    if (template.formula[templateOccurrence] || template.kind[templateOccurrence] === SELECTION)
      for (const readOccurrence of template.reads[templateOccurrence])
        if (readOccurrence >= template.count) for (const target of readExternalTargets(state, map[readOccurrence])) {
          const set = state.extReaders[target]!;
          set.delete(id);
          journalCall(state, UNDO, () => set.add(id));
        }
  }
}
