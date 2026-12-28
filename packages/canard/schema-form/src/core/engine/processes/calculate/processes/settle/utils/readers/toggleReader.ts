import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../structures/state/types/formReading';
import { journalCall } from '../journal/journalCall';

/**
 * Register a rule or a position cell as a reader of an occurrence outside its instance, or remove it. The change is
 * journaled before it is made, so a rollback finds it whatever stops the input. A changed target then queues
 * its rules through `enqueueReaders` and its cells through `compareAddress`.
 * @param state - The state; changes `cellReaders` of the target for a position cell, `extReaders` for a rule.
 * @param target - The occurrence that is read.
 * @param reader - The rule or cell that reads it.
 * @param isOn - True to register, false to remove; nothing happens when the reader is so already.
 */
export function toggleReader(
  state: FormReading,
  target: number,
  reader: number,
  isOn: boolean,
): void {
  const column =
    state.kind[reader] === CELL ? state.cellReaders : state.extReaders;
  const readers = column[target] ?? new Set<number>();
  if (readers.has(reader) === isOn) return;
  journalCall(state, () => setReader(readers, reader, !isOn));
  column[target] = readers;
  setReader(readers, reader, isOn);
}
/** Add a reader to a set or take it out. */
function setReader(readers: Set<number>, reader: number, isOn: boolean): void {
  if (isOn) readers.add(reader);
  else readers.delete(reader);
}
