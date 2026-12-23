import type { Graph } from '../../../../../structures/graph/types/graph';
import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../journal/journalWrite';

/** Rebind a shell's compiled coordinate without changing its source or lifetime. */
export function switchRegion(
  state: State,
  id: number,
  region: Graph,
  map: number[],
): void {
  journalWrite(state, state.template, id, state.template[id]);
  journalWrite(state, state.local, id, state.local[id]);
  journalWrite(state, state.instanceMap, id, state.instanceMap[id]);
  journalWrite(state, state.rank, id, state.rank[id]);
  journalWrite(state, state.selectionAt, id, state.selectionAt[id]);
  journalWrite(state, state.placeChild, id, state.placeChild[id]);
  journalWrite(state, state.readView, id, state.readView[id]);
  journalWrite(state, state.installValue, id, state.installValue[id]);
  journalWrite(state, state.readAccepted, id, state.readAccepted[id]);
  journalWrite(state, state.acceptAt, id, state.acceptAt[id]);
  journalWrite(state, state.formulaAt, id, state.formulaAt[id]);
  state.installValue[id] = region.installValue![0];
  state.readAccepted[id] = region.readAccepted![0];
  state.acceptAt[id] = region.accept[0];
  state.formulaAt[id] = region.formula[0];
  state.selectionAt[id] = region.selections?.get(0);
  state.placeChild[id] = region.placeChild![0];
  state.readView[id] = region.readView![0];
  state.template[id] = region;
  state.local[id] = 0;
  state.instanceMap[id] = map;
  state.rank[id] = region.rank[0];
}
