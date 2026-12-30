import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaSite } from '../../../../structures/contract/types/calculator';
import type { Kind } from '../../../../structures/contract/types/graphInput';

/**
 * Read the kinds a field takes now. The node, its schema and its warnings all ask here whether null is one of them, so they
 * cannot disagree.
 * @param site - The field's schema facts
 * @returns The solved kinds. While the types that apply share none, these are the kinds of the first one, which only name the
 *   field: null is not among them, because the form then takes no value at all.
 */
export const readAcceptedKinds = ({
  kinds,
  hasTypeConflict,
}: Pick<SchemaSite, 'kinds' | 'hasTypeConflict'>): readonly Kind[] =>
  hasTypeConflict && kinds.includes(SCHEMA_TYPE_NULL)
    ? kinds.filter((kind) => kind !== SCHEMA_TYPE_NULL)
    : kinds;
