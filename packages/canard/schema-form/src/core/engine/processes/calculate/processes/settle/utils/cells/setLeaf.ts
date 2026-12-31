import type { State } from '../../../../structures/state/types/state';
import { readView } from '../../../../structures/state/utils/readings/readView';
import { journalWrite } from '../journal/journalWrite';
import { listChanged } from './listChanged';
import { markChanged } from './markChanged';

/**
 * Set a live leaf field's solved value, journaled; a value `Object.is` as the current one changes nothing.
 * @param state - The state; writes `solved`, and may mark the rule field touched, list the leaf, queue its
 *   container and queue its readers.
 * @param id - A leaf that is live or just left.
 * @param value - The new solved value, already copied on entry. When the value seen at the field's path in the
 *   output is unchanged, the write is quiet: it only reaches the commit and queues no reader.
 * @param hasLeft - Whether the field just left. The setting that told whether its empty value shows left with it, so what
 *   showed cannot be compared and the write is never quiet.
 */
export function setLeaf(
  state: State,
  id: number,
  value: unknown,
  hasLeft = false,
): void {
  if (Object.is(state.solved[id], value)) return;
  // Readers consume the value at the path; a local change that leaves it equal reaches only the commit.
  const isQuiet =
    !hasLeft &&
    Object.is(
      readView(state, id, state.solved[id]),
      readView(state, id, value),
    );
  journalWrite(state, 'solved', id);
  state.solved[id] = value;
  const template = state.template[id];
  const local = state.local[id];
  if (template.injectionRules?.has(local)) state.work.handlerQueue.add(id);
  if (isQuiet) {
    if (state.instrument) state.instrument.quietChanges++;
    listChanged(state, id);
    return;
  }
  markChanged(state, id);
}
