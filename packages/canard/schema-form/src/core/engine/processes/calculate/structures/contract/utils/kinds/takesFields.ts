import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaSite } from '../../types/calculator';

/**
 * Tell whether a field can have fields of its own now. Fields belong to an object, and another kind that writes `properties`
 * beside its type never has one. The node, a handler and the next row of a list all ask here, so they show the same.
 * @param site - The field's schema facts
 * @returns Whether an object is among the solved kinds; also true while no declaration states a kind.
 */
export const takesFields = ({ kinds }: Pick<SchemaSite, 'kinds'>): boolean =>
  !kinds.length || kinds.includes(SCHEMA_TYPE_OBJECT);
