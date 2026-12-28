import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import { isField } from '../../../../../structures/graph/utils/isField';
import type { State } from '../../../../../structures/state/types/state';
import { listDifference } from './listDifference';
import type { InstanceTree } from './readInstanceTree';

/**
 * Compare the counts and places the form keeps about its rows and live fields with its instances.
 * @param state - The settled form; read only.
 * @param tree - Its instances.
 * @param free - The occurrences the form holds free for later rows, each as often as it is listed.
 * @returns One line per difference.
 */
export function listTreeDifferences(
  state: State,
  { ids }: InstanceTree,
  free: readonly number[],
): string[] {
  const live = state.kind.flatMap((kind, id) =>
    state.live[id] && isField(kind) ? [id] : [],
  );
  const arrays = [...ids].filter((id) => state.kind[id] === ARRAY);
  return [
    ...arrays.flatMap((id) => {
      const rows = state.items[id] ?? [];
      return [
        ...listDifference('members of ' + id, state.members[id], rows.length),
        ...rows.flatMap((row, place) =>
          listDifference(
            'array and place of row ' + row,
            [state.parent[row], state.pos[row]],
            [id, place],
          ),
        ),
      ];
    }),
    ...listDifference(
      'live fields outside the form',
      live.filter((id) => !ids.has(id)),
      [],
    ),
    ...listDifference('liveCount', state.liveCount, live.length),
    ...listDifference(
      'free occurrences in use',
      free.filter((id) => ids.has(id)),
      [],
    ),
    // The next input runs them again, and by then another row can have the number.
    ...listDifference(
      'pending rules outside the form',
      [...state.pending].filter((id) => !ids.has(id)),
      [],
    ),
    // An ended row keeps its last published value until its number is taken again, so only what this commit published is
    // asked.
    ...listDifference(
      'values published outside the form',
      state.lastNotify.filter(
        (id) => !ids.has(id) && state.published[id] !== undefined,
      ),
      [],
    ),
    // Two rows would get the number of an occurrence that is free twice, and no row that of one in neither place.
    ...listDifference(
      'occurrences free twice',
      free.filter((id, index) => free.indexOf(id) !== index),
      [],
    ),
    ...listDifference(
      'occurrences neither in use nor free',
      [...state.kind.keys()].filter((id) => !ids.has(id) && !free.includes(id)),
      [],
    ),
  ];
}
