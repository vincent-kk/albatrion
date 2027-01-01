import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaSite } from '../../../structures/contract/types/calculator';
import { ARRAY, OBJECT } from '../../../structures/graph/constants/occurrenceKinds';

/**
 * The kind of a field's place by its occurrence kind, where that is one with children (`SchemaSite.container`). A place without children
 * has none, also where its value is a whole object or list. A table, because every reading asks for it.
 */
export const CONTAINER_NAMES: Readonly<Record<number, SchemaSite['container']>> = Object.freeze({
  [OBJECT]: SCHEMA_TYPE_OBJECT,
  [ARRAY]: SCHEMA_TYPE_ARRAY,
});
