import type { State } from '../../../../../../structures/state/types/state';
import { journalCall } from '../../../journal/journalCall';
import type { WatchChanges } from './recordWatchChange';

/**
 * Publish the final membership of each changed position in one journaled replacement.
 * No list edit can notify a watcher between joining the new paths and leaving the old ones.
 * @param state - The form receiving the watches and undo entries.
 * @param changes - Changes of one flush, in the order cells joined their new paths.
 */
export function applyWatchChanges(state: State, changes: WatchChanges): void {
  for (const [slot, positions] of changes)
    for (const [position, cells] of positions) {
      const before = state.watch[slot]?.get(position) ?? [];
      const after = before.filter((cell) => cells.get(cell) !== false);
      for (const [cell, enters] of cells) if (enters) after.push(cell);
      journalCall(state, () => setWatch(state, slot, position, before));
      setWatch(state, slot, position, after);
    }
}

/** An array left without watched positions takes the fast path in notifyItems. */
function setWatch(
  state: State,
  slot: number,
  position: number,
  cells: number[],
): void {
  const watch = (state.watch[slot] ??= new Map());
  if (cells.length > 0) watch.set(position, cells);
  else watch.delete(position);
  if (watch.size === 0) state.watch[slot] = undefined;
}
