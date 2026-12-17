import { isPlainObject } from '@winglet/common-utils/filter';

import { SUPPLIED_RECURSIVE_DEPTH } from '../../constants/suppliedRecursiveDepth';
import type { Form } from '../../../../structures/state/types/form';
import { listChanged } from '../cells/listChanged';
import { enqueueReaders } from '../queue/enqueueReaders';
import { activate } from './activate';
import { instantiate } from './instantiate';
import { switchRegion } from './expandPropertyRegion/switchRegion';
import { hasRegionAncestor } from './hasRegionAncestor';

/**
 * Bind a property's finite region on first visit or when input supplies its repeated shell (MODEL 82, 84).
 * @param form - The working layout and its journal.
 * @param id - The live or reserved property binding.
 * @param supplied - The portion this operation supplies, if any.
 * @returns True when the existing lifetime acquired children.
 */
export function expandPropertyRegion(form: Form, id: number, supplied: unknown): boolean {
  const template = form.template[id];
  const region = template.propertyRegions?.get(form.local[id]);
  if (!region || form.depth[id] >= SUPPLIED_RECURSIVE_DEPTH) return false;
  const parent = form.parent[id];
  if (!isPlainObject(supplied) && hasRegionAncestor(form, parent, region)) return false;
  const map = instantiate(form, region, form.instanceMap[parent], parent, form.depth[id], id);
  enqueueReaders(form, id);
  switchRegion(form, id, region, map);
  activate(form, region, map);
  if (form.injections) (form.injections.regions ??= new Set()).add(id);
  listChanged(form, id);
  return true;
}
