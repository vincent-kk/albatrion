import type { State } from '../../../../../../structures/state/types/state';

/** Read an entry of a column as the input found it. */
export type ReadEntry = (column: 'live' | 'solved', id: number) => unknown;

/**
 * Read liveness and decisions as they stood before the input, from the journal: a row the input removed has lost its
 * own, but the row that takes its place is read through them.
 * @param state - The state inside the input; the journal holds everything the input changed so far.
 * @returns The reader.
 */
export function readEntryState(state: State): ReadEntry {
  const before = {
    live: new Map<number, unknown>(),
    solved: new Map<number, unknown>(),
  };
  for (let entry = state.journalKind.length - 1; entry >= 0; entry--) {
    const column = state.journalColumn[entry];
    if (column !== state.live && column !== state.solved) continue;
    before[column === state.live ? 'live' : 'solved'].set(
      state.journalAt[entry],
      state.journalBefore[entry],
    );
  }
  return (column, id) =>
    before[column].has(id) ? before[column].get(id) : state[column][id];
}
