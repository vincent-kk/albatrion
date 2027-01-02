import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';

/** Tell whether a field of an edge can hold an object or a list. */
export const takesContainer = ({ shape: { kinds } }: EdgeInput): boolean =>
  kinds.includes(SCHEMA_TYPE_OBJECT) || kinds.includes(SCHEMA_TYPE_ARRAY);
