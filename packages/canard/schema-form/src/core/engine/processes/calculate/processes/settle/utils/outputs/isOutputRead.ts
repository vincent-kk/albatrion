import type { State } from '../../../../structures/state/types/state';
import { hasReaders } from '../queue/hasReaders';

/**
 * Tell whether something reads the output of an occurrence now: a rule at it or around it, or a position cell there that a
 * rule reads. Nothing keeps the output of any other container while a form settles; the commit builds it.
 * @param state - The state; reads the registered readers.
 * @param id - Any occurrence. One no expression can read (`Graph.produced`), a leaf among them, has no output to keep.
 * @param known - Ancestor decisions shared only during a single drain with fixed registrations.
 * @returns Whether the output is kept for a current reader.
 */
export function isOutputRead(
  state: State,
  id: number,
  known?: Map<number, boolean>,
): boolean {
  const visited: number[] | undefined = known && [];
  let isRead = false;
  for (
    let at = id;
    at >= 0 && state.template[at].produced[state.local[at]];
    at = state.parent[at]
  ) {
    const knownAnswer = known?.get(at);
    if (knownAnswer !== undefined) {
      isRead = knownAnswer;
      break;
    }
    visited?.push(at);
    if (hasReaders(state, at) || hasReadingCell(state, at)) {
      isRead = true;
      break;
    }
  }
  if (visited) for (const at of visited) known!.set(at, isRead);
  return isRead;
}

/** A cell needs the current output only while some rule reads the cell. */
function hasReadingCell(state: State, at: number): boolean {
  for (const cell of state.cellReaders[state.slot[at]] ?? [])
    if (hasReaders(state, cell)) return true;
  return false;
}
