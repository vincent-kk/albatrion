import { isPlainObject } from '@winglet/common-utils/filter';

import { SUPPLIED_RECURSIVE_DEPTH } from '../../constants/suppliedRecursiveDepth';
import type { State } from '../../../../structures/state/types/state';
import { listChanged } from '../cells/listChanged';
import { enqueueReaders } from '../queue/enqueueReaders';
import { activate } from './activate';
import { instantiate } from './instantiate';
import { switchRegion } from './expandPropertyRegion/switchRegion';
import { hasRegionAncestor } from './hasRegionAncestor';

/**
 * Bind a property's finite region on first visit or when input supplies its repeated shell (MODEL 82, 84).
 * @param state - The working layout and its journal.
 * @param id - The live or reserved property binding.
 * @param supplied - The portion this operation supplies, if any.
 * @returns True when the existing lifetime acquired children.
 */
export function expandPropertyRegion(state: State, id: number, supplied: unknown): boolean {
  const template = state.template[id];
  const region = template.propertyRegions?.get(state.local[id]);
  if (!region || state.depth[id] >= SUPPLIED_RECURSIVE_DEPTH) return false;
  const parent = state.parent[id];
  if (!isPlainObject(supplied) && hasRegionAncestor(state, parent, region)) return false;
  const map = instantiate(state, region, state.instanceMap[parent], parent, state.depth[id], id);
  enqueueReaders(state, id);
  switchRegion(state, id, region, map);
  activate(state, region, map);
  if (state.injections) (state.injections.regions ??= new Set()).add(id);
  listChanged(state, id);
  return true;
}
