import { beginOperation } from '../../../../../processes/settle/operate/utils/writes/beginOperation';
import { journalWrite } from '../../../../../processes/settle/utils/journal/journalWrite';
import { holdEntry } from '../../../../../processes/settle/wave/utils/entry/holdEntry';
import {
  FLAG,
  GATE,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Begin an operation that asks every condition and presentation rule again: they forget what they read, because their
 * decision follows from the facts alone. A formula and a handler keep it, because what they observed last is a part of
 * what settles: forgetting it asks them for a write the form does not owe. The values the last operation protected from
 * the rules are protected again.
 * @param state - The settled form, before another operation empties the journal of the last one; every change is
 *   journaled.
 * @param ids - The occurrences of the form.
 */
export function repeatInput(state: State, ids: ReadonlySet<number>): void {
  const last = state.operation;
  beginOperation(state);
  for (const id of ids) {
    if ([GATE, FLAG].includes(state.kind[id]!) && state.key[id]) {
      journalWrite(state, 'key', id);
      state.key[id] = undefined;
    }
    if (!isField(state.kind[id]!) || !state.live[id]) continue;
    const slot = state.slot[id]!;
    if (state.heldAt[slot] === last) holdEntry(state, id);
  }
}
