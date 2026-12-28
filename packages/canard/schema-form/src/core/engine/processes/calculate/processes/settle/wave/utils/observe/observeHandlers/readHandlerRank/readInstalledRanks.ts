import type { BoundRanks } from '../../../../../../../../../foundations/utils/ranks/boundRanks';
import { rebaseRank } from '../../../../../../../../../foundations/utils/ranks/rebaseRank';
import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findPlacedRoot } from './findPlacedRoot';

/**
 * Read what the ranks at the root of an installed template are from the root of the form.
 * @param state - The mounted layout; keeps the result for the installed template.
 * @param root - The root of a template that stands at several places.
 * @returns The same object until the template, or one around it, stands at another place.
 */
export function readInstalledRanks(state: State, root: number): BoundRanks {
  const placed = readPlace(state, root);
  const outer = findPlacedRoot(state, state.parent[root]);
  const around = outer < 0 ? undefined : readInstalledRanks(state, outer);
  const known = state.installedRanks.get(state.instanceMap[root]);
  if (known && known.placed === placed && known.around === around)
    return known.ranks;
  const ranks = around
    ? {
        template: placed.template,
        place: placed.place.map((rank) => rebaseRank(rank, around)),
      }
    : placed;
  state.installedRanks.set(state.instanceMap[root], { placed, around, ranks });
  return ranks;
}

/** Read the ranks its place gives a template: a row by its position in the list, a region by the property that opens it. */
function readPlace(state: State, root: number): BoundRanks {
  const up = state.parent[root];
  const graph = state.template[up];
  if (state.kind[up] === ARRAY) {
    const places = graph.placedRanks!.get(state.local[up])!;
    return places[
      Math.min(
        state.pos[state.slot[root]],
        graph.prefix[state.local[up]]?.length ?? 0,
      )
    ];
  }
  const shells = graph.childByKey[state.local[up]]!.get(
    state.template[root].key[0],
  )!;
  const shell = shells.find(
    (id) => graph.propertyRegions!.get(id) === state.template[root],
  )!;
  return graph.placedRanks!.get(shell)![0];
}
