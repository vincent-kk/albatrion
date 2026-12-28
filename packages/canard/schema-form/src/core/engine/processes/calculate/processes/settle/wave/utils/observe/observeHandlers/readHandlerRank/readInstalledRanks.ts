import type { BoundRanks } from '../../../../../../../../../foundations/utils/ranks/boundRanks';
import { rebaseRank } from '../../../../../../../../../foundations/utils/ranks/rebaseRank';
import { ARRAY } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { findPlacedInstance, readHolder } from './findPlacedInstance';

/**
 * Read what the ranks at the root of an installed template are from the root of the form.
 * @param state - The mounted layout; keeps the result for the installed template.
 * @param map - An instance of a template that stands at several places.
 * @returns The same object until the template, or one around it, stands at another place.
 */
export function readInstalledRanks(state: State, map: InstanceMap): BoundRanks {
  const placed = readPlace(state, map);
  const outer = findPlacedInstance(state, readHolder(state, map));
  const around = outer && readInstalledRanks(state, outer);
  const known = state.installedRanks.get(map);
  if (known && known.placed === placed && known.around === around)
    return known.ranks;
  const ranks = around
    ? {
        template: placed.template,
        place: placed.place.map((rank) => rebaseRank(rank, around)),
      }
    : placed;
  state.installedRanks.set(map, { placed, around, ranks });
  return ranks;
}

/** Read the ranks its place gives a template: a row by its position in the list, a region by the property that opens it. */
function readPlace(state: State, map: InstanceMap): BoundRanks {
  const holder = readHolder(state, map);
  const graph = state.template[holder];
  const local = state.local[holder];
  const places = graph.placedRanks!.get(local)!;
  if (state.kind[holder] !== ARRAY) return places[0];
  const position = state.pos[state.slot[map[0]]];
  return places[Math.min(position, graph.prefix[local]?.length ?? 0)];
}
