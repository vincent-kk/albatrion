import { readExit } from './readExit';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';

/**
 * Find the occurrence whose departure setting a departing field takes (MODEL 356, commit rule 2: its own setting,
 * else that of its nearest departing ancestor with one), and record the field's path below it.
 * @param state - The mounted state at commit. Reads the departure settings, `parent`, `kind`, `pos`, `baseFlipAt`,
 * `wasLive` and `live`.
 * @param id - A departing field: live in `x₀`, not live now.
 * @param base - The baseline operation stamp `x₀` of this settlement; an ancestor that flipped before it is not
 * departing.
 * @param path - An empty list; this function appends the keys from the field up to the owner, the field's own first
 * (an array position as its decimal string).
 * @param replacements - Defined registered resolver results supplied by eligible departures.
 * @returns The owner's occurrence id, or -1 when no departing ancestor up to the first one that is not departing
 * declares a setting.
 */
export function findDepartureOwner(
  state: State,
  id: number,
  base: number,
  path: string[],
  replacements: ReadonlyMap<number, unknown> | undefined,
): number {
  let owner = id;
  for (;;) {
    const exit = readExit(state, owner);
    if (exit.unset !== undefined || exit.inactiveValue !== undefined || replacements?.has(owner)) return owner;
    const up = state.parent[owner];
    if (
      up < 0 ||
      state.baseFlipAt[up] < base ||
      !state.wasLive[up] ||
      state.live[up]
    )
      return -1;
    path.push(
      state.kind[up] === ARRAY
        ? String(state.pos[state.slot[owner]])
        : state.template[owner].key[state.local[owner]],
    );
    owner = up;
  }
}
