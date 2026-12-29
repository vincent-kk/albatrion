import type { BoundRanks } from '../../../../../../../../../foundations/utils/ranks/boundRanks';
import { rebaseRankAt } from '../../../../../../../../../foundations/utils/ranks/rebaseRankAt';
import type { PlacedRanks } from '../../../../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { listOpenWays } from '../../../../../../../structures/state/utils/selections/listOpenWays';
import { readInstanceHolder } from '../../../../../utils/instances/readInstanceHolder';
import { findPlacedInstance } from './findPlacedInstance';

/**
 * Read what the ranks at the root of an installed template are from the root of the form.
 * @param state - The mounted layout; keeps the result for the installed template.
 * @param map - An instance of a template whose ranks depend on the place.
 * @returns The same object until the template, or one around it, stands at another place or applies in another way.
 */
export function readInstalledRanks(state: State, map: InstanceMap): BoundRanks {
  const holder = readInstanceHolder(state, map);
  const placed = readPlace(state, map, holder);
  const ways = listOpenWays(state, state.instanceMap[holder], placed);
  const outer = findPlacedInstance(state, holder);
  const around = outer && readInstalledRanks(state, outer);
  const known = state.installedRanks.get(map);
  if (
    known &&
    known.around === around &&
    known.ways.length === ways.length &&
    known.ways.every((way, index) => way === ways[index])
  )
    return known.ranks;
  const place = ways.map(({ rank, placedRoot }) =>
    around ? rebaseRankAt(rank, placedRoot, around) : rank,
  );
  const ranks = { template: placed.template, place };
  state.installedRanks.set(map, { ways, around, ranks });
  return ranks;
}

/** Read what the compiled place knows: for a row by its position in the list, for a region by the property that opens it. */
function readPlace(
  state: State,
  map: InstanceMap,
  holder: number,
): PlacedRanks {
  const graph = state.template[holder];
  const local = state.local[holder];
  const places = graph.placedRanks!.get(local)!;
  if (holder === map[0]) return places[0];
  const position = state.pos[state.slot[map[0]]];
  return places[Math.min(position, graph.prefix[local]?.length ?? 0)];
}
