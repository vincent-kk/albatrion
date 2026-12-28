import type { State } from '../../../../structures/state/types/state';
import { readRegion } from '../../../../structures/state/utils/address/readRegion';
import { listChanged } from '../cells/listChanged';
import { journalWrite } from '../journal/journalWrite';
import { enqueueReaders } from '../queue/enqueueReaders';
import { toggleReader } from '../readers/toggleReader';
import { activate } from './activate';
import { instantiate } from './instantiate';

/**
 * Bind the fields of a property that refers to an enclosing declaration, once per occurrence. The property itself keeps
 * its place: its conditions, its flags and the other types of its address stay those of the graph that holds it.
 * @param state - The working layout and its journal.
 * @param id - The live or reserved property binding.
 * @returns True when the existing lifetime acquired children.
 */
export function expandPropertyRegion(state: State, id: number): boolean {
  const template = state.template[id];
  const region = template.propertyRegions?.get(state.local[id]);
  if (!region || readRegion(state, id)) return false;
  const map = instantiate(
    state,
    region,
    state.instanceMap[id],
    state.parent[id],
    state.depth[id],
    id,
    template.answersAt?.get(state.local[id])?.[0],
  );
  enqueueReaders(state, id);
  for (const cell of state.cellReaders[state.slot[id]] ?? [])
    state.rebinds.add(cell);
  // A rule below that reads the property reads the one the place holds.
  for (const reader of region.readers[0])
    toggleReader(state, id, map[reader], true);
  journalWrite(state, 'contentTemplate', id);
  journalWrite(state, 'contentLocal', id);
  journalWrite(state, 'contentMap', id);
  state.contentTemplate[id] = region;
  state.contentLocal[id] = 0;
  state.contentMap[id] = map;
  activate(state, region, map);
  if (state.injections) (state.injections.regions ??= new Set()).add(id);
  listChanged(state, id);
  return true;
}
