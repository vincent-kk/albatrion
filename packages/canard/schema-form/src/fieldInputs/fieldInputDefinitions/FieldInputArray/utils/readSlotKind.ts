import { isArray } from '@winglet/common-utils/filter';

import type { FieldInputProps } from '@/schema-form/types';
import {
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_STRING,
} from '@/schema-form/constants/jsonSchemaTypes';

import { SLOT_KIND_FILL } from '../constants/arraySlot';

/** Native control an empty slot draws: a typed input, or a fill button for anything a single input cannot hold. */
export type SlotKind = 'text' | 'number' | 'checkbox' | 'fill';

/**
 * Choose the control for one empty slot from the schema of its position.
 * @param jsonSchema - Effective array schema; `items` declares only the positions past `prefixItems`, and `additionalItems` those past
 * a list of `items`.
 * @param index - Slot position in the array.
 * @param itemSchema - Selected live candidate schema, when the slot already has a node.
 * @returns `text`, `number` or `checkbox` for a plain primitive position, otherwise `fill`.
 */
export const readSlotKind = (
  jsonSchema: FieldInputProps<any[]>['jsonSchema'],
  index: number,
  itemSchema?: FieldInputProps<any[]>['node']['jsonSchema'],
): SlotKind => {
  const { prefixItems, items, additionalItems } = jsonSchema;
  const [tuple, rest] = isArray(items)
    ? [items, additionalItems]
    : [prefixItems, items];
  const schema =
    itemSchema ?? (tuple && index < tuple.length ? tuple[index] : rest);
  if (!schema || typeof schema !== 'object' || schema.enum || schema.format)
    return SLOT_KIND_FILL;
  const type = [schema.type].flat().find((item) => item !== SCHEMA_TYPE_NULL);
  if (type === SCHEMA_TYPE_STRING) return 'text';
  if (type === SCHEMA_TYPE_NUMBER || type === SCHEMA_TYPE_INTEGER)
    return 'number';
  return type === SCHEMA_TYPE_BOOLEAN ? 'checkbox' : SLOT_KIND_FILL;
};
