import { beginOperation } from '../../../../../processes/settle/operate/utils/writes/beginOperation';
import { journalWrite } from '../../../../../processes/settle/utils/journal/journalWrite';
import { holdEntry } from '../../../../../processes/settle/wave/utils/entry/holdEntry';
import {
  FLAG,
  GATE,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../structures/state/types/state';

/** Facts no rule reads. A rule that remembers them runs, while one that remembers nothing may keep the field's value. */
const UNREAD = Object.freeze([Symbol('unread'), undefined]) as any;

/** What a settlement remembers of the rules: the facts of a condition or a formula, and what a handler saw. */
type Memory = 'key' | 'injectKey';

/**
 * Begin an operation in which no rule can lean on what it remembers. Conditions and presentation rules forget it,
 * because their decision follows from the facts alone. A formula or a handler forgets it when the last operation ran
 * it: the value of its target is then its result, while an older result may have been written over since. The values
 * the last operation protected from the rules are protected again.
 * @param state - The settled form, before another operation empties the journal of the last one; every change is
 *   journaled.
 * @param ids - The occurrences of the form.
 */
export function repeatInput(state: State, ids: ReadonlySet<number>): void {
  const last = state.operation;
  const listRun = (memory: Memory): Set<number> =>
    new Set(
      state.journalAt.filter((_, at) => state.journalColumn[at] === memory),
    );
  const [formulas, handlers] = [listRun('key'), listRun('injectKey')];
  beginOperation(state);
  const remember = (memory: Memory, at: number, facts: any): void => {
    if (!state[memory][at]) return;
    journalWrite(state, memory, at);
    state[memory][at] = facts;
  };
  for (const id of ids) {
    if ([GATE, FLAG].includes(state.kind[id]!)) remember('key', id, undefined);
    if (!isField(state.kind[id]!) || !state.live[id]) continue;
    const slot = state.slot[id]!;
    if (state.heldAt[slot] === last) holdEntry(state, id);
    if (formulas.has(slot)) remember('key', slot, UNREAD);
    if (handlers.has(slot)) remember('injectKey', slot, UNREAD);
  }
}
