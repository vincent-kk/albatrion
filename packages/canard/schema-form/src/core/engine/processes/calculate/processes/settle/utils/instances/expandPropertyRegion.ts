import type { State } from '../../../../structures/state/types/state';
import { listChanged } from '../cells/listChanged';
import { enqueueReaders } from '../queue/enqueueReaders';
import { activate } from './activate';
import { switchRegion } from './expandPropertyRegion/switchRegion';
import { instantiate } from './instantiate';

/**
 * Bind the fields of a property that refers to an enclosing declaration, once per occurrence.
 * @param state - The working layout and its journal.
 * @param id - The live or reserved property binding.
 * @returns True when the existing lifetime acquired children.
 */
export function expandPropertyRegion(state: State, id: number): boolean {
  const template = state.template[id];
  const region = template.propertyRegions?.get(state.local[id]);
  if (!region) return false;
  const parent = state.parent[id];
  const map = instantiate(
    state,
    region,
    state.instanceMap[parent],
    parent,
    state.depth[id],
    id,
  );
  enqueueReaders(state, id);
  for (const cell of state.cellReaders[state.slot[id]] ?? [])
    state.rebinds.add(cell);
  switchRegion(state, id, region, map);
  activate(state, region, map);
  if (state.injections) (state.injections.regions ??= new Set()).add(id);
  listChanged(state, id);
  return true;
}
