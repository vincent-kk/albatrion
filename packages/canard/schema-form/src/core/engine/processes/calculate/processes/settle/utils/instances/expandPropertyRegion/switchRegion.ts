import type { Graph } from '../../../../../structures/graph/types/graph';
import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../journal/journalWrite';
import { toggleReader } from '../../readers/toggleReader';
import { readInstanceRank } from '../readInstanceRank';

/** Rebind a shell's compiled coordinate without changing its source or lifetime. */
export function switchRegion(
  state: State,
  id: number,
  region: Graph,
  map: number[],
): void {
  const enclosing = state.instanceMap[id];
  for (const reader of state.template[id].readers[state.local[id]])
    toggleReader(state, id, enclosing[reader], true);
  journalWrite(state, 'template', id);
  journalWrite(state, 'local', id);
  journalWrite(state, 'instanceMap', id);
  journalWrite(state, 'rank', id);
  journalWrite(state, 'selectionAt', id);
  journalWrite(state, 'placeChild', id);
  journalWrite(state, 'installValue', id);
  journalWrite(state, 'readAccepted', id);
  journalWrite(state, 'acceptAt', id);
  journalWrite(state, 'formulaAt', id);
  state.installValue[id] = region.installValue![0];
  state.readAccepted[id] = region.readAccepted![0];
  state.acceptAt[id] = region.accept[0];
  state.formulaAt[id] = region.formula[0];
  state.selectionAt[id] = region.selections?.get(0);
  state.placeChild[id] = region.placeChild![0];
  state.template[id] = region;
  state.local[id] = 0;
  state.instanceMap[id] = map;
  const rank = region.rank[0];
  state.rank[id] = rank < 0 ? -1 : readInstanceRank(rank, state.depth[id], state.graph.stride);
}
