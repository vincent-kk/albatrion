import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { hasRegionAncestor } from './hasRegionAncestor';

/**
 * Leave calculated nested containers for the next completed discovery round (MODEL 287, 304).
 * @param form - The working layout and currently installing formula authority.
 * @param id - The reached source binding.
 * @param value - The inherited calculated portion.
 * @returns Whether installation must await the layout frontier.
 */
export function deferCalculatedPortion(form: Form, id: number, value: unknown): boolean {
  const state = form.injections;
  const install = state?.installingLayout;
  if (!state || !install || install.id === id) return false;
  const { authority } = install;
  if (form.kind[id] === ARRAY && isArray(value)) {
    (state.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_ARRAY, value, authority });
    return true;
  }
  const region = form.template[id].propertyRegions?.get(form.local[id]);
  if (!region || !isPlainObject(value) || !hasRegionAncestor(form, form.parent[id], region)) return false;
  (state.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_OBJECT, value, authority });
  return true;
}
