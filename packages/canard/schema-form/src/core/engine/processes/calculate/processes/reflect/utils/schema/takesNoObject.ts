import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_TYPE_OBJECT } from '@/schema-form/constants/jsonSchemaTypes';

/**
 * Tell whether the types a field shows leave an object out, so that no field stands below it: with `null` alone, for instance,
 * where the types of its declarations share nothing else.
 * @param settings - The settings of the field, whose `type` holds the types that apply together.
 * @returns False where no type is stated.
 */
export const takesNoObject = ({
  type,
}: Readonly<Record<string, unknown>>): boolean =>
  type !== undefined &&
  (isArray(type) ? !type.includes(SCHEMA_TYPE_OBJECT) : type !== SCHEMA_TYPE_OBJECT);
