import { CELL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { FormReading } from '../../../../structures/state/types/formReading';
import type { ExternalReaders } from '../../../../structures/state/types/occurrenceTable';
import { journalCall } from '../journal/journalCall';

/**
 * Register a rule or a position cell as a reader of an occurrence outside its instance, or remove it. The change is
 * journaled before it is made, so a rollback finds it whatever stops the input. A changed target then queues its
 * readers through `enqueueReaders`.
 * @param state - The state; changes `extReaders` of the target.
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
  const readers: ExternalReaders = state.extReaders[target] ?? new Set();
  if (readers.has(reader) === isOn) return;
  // Decided once: when the change is undone, the id may stand for an occurrence of another kind.
  const isCell = state.kind[reader] === CELL;
  const set = (isAdded: boolean) => {
    setReader(readers, reader, isAdded);
    if (isCell) setCell(readers, reader, isAdded);
  };
  journalCall(state, () => set(!isOn));
  state.extReaders[target] = readers;
  set(isOn);
}
/** Add a reader to a set or take it out. */
function setReader(readers: Set<number>, reader: number, isOn: boolean): void {
  if (isOn) readers.add(reader);
  else readers.delete(reader);
}
/** Add a position cell to the cells among the readers or take it out. */
function setCell(readers: ExternalReaders, cell: number, isOn: boolean): void {
  readers.cells ??= new Set();
  setReader(readers.cells, cell, isOn);
  if (readers.cells.size === 0) readers.cells = undefined;
}
