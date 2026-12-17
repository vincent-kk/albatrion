import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { hasRegionAncestor } from './hasRegionAncestor';

/**
 * Leave calculated nested containers for the next completed discovery round (MODEL 287, 304).
 * @param state - The working layout and currently installing formula authority.
 * @param id - The reached source binding.
 * @param value - The inherited calculated portion.
 * @returns Whether installation must await the layout frontier.
 */
export function deferCalculatedPortion(state: State, id: number, value: unknown): boolean {
  const injectionState = state.injections;
  const install = injectionState?.installingLayout;
  if (!injectionState || !install || install.id === id) return false;
  const { authority } = install;
  if (state.kind[id] === ARRAY && isArray(value)) {
    (injectionState.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_ARRAY, value, authority });
    return true;
  }
  const region = state.template[id].propertyRegions?.get(state.local[id]);
  if (!region || !isPlainObject(value) || !hasRegionAncestor(state, state.parent[id], region)) return false;
  (injectionState.layoutProposals ??= new Map()).set(id, { kind: SCHEMA_TYPE_OBJECT, value, authority });
  return true;
}
