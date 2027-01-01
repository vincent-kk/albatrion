import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the kind of a field's place where that is one with children (`SchemaSite.container`).
 * @param state - The core state; reads the kinds of the occurrences.
 * @param id - A field occurrence.
 * @returns Undefined for a place without children, also where its value is a whole object or list.
 */
export const readContainer = (state: State, id: number): SchemaSite['container'] => {
  if (state.kind[id] === OBJECT) return SCHEMA_TYPE_OBJECT;
  return state.kind[id] === ARRAY ? SCHEMA_TYPE_ARRAY : undefined;
};
