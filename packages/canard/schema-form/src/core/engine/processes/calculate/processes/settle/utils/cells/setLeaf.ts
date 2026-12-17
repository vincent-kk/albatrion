import type { State } from '../../../../structures/state/types/state';
import { enqueueReaders } from '../queue/enqueueReaders';
import { markRuleTouched } from '../queue/markRuleTouched';
import { listChanged } from './listChanged';
import { markChanged } from './markChanged';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set a live leaf field's solved value, journaled; a value `Object.is` as the current one changes nothing.
 * @param state - The state; writes `solved`, and may mark the rule field touched, list the leaf, queue its
 *   container and queue its readers.
 * @param id - A live leaf occurrence id.
 * @param value - The new solved value, already copied on entry. When the value seen at the field's path in the
 *   output is unchanged, the write is quiet: it only reaches the commit and queues no reader.
 */
export function setLeaf(state: State, id: number, value: unknown) {
  if (Object.is(state.solved[id], value)) return;
  // Readers consume the value at the path; a local change that leaves it equal reaches only the commit.
  const readView = state.readView[id];
  const quiet = Object.is(readView(state, id, state.solved[id]), readView(state, id, value));
  journalWrite(state, state.solved, id, state.solved[id]);
  state.solved[id] = value;
  const template = state.template[id];
  const local = state.local[id];
  if (template.injectionRules?.has(local)) markRuleTouched(state, id);
  if (quiet) {
    if (state.instrument) state.instrument.quietChanges++;
    listChanged(state, id);
    return;
  }
  markChanged(state, id);
  enqueueReaders(state, id);
}
