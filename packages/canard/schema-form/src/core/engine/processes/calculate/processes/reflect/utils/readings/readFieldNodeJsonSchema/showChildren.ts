import { isArray } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../../structures/record';
import { readTupleKeyword } from '../../schema/readTupleKeyword';

/** Settings of one field by keyword. */
type Settings = Exclude<BlueprintSchema, boolean>;

/** Settings that are still being put together. */
type Draft = Record<string, unknown>;

/**
 * Put the schemas of the children that are there into the settings of their parent.
 * @param node - The parent.
 * @param own - Its own settings.
 * @param read - Reads the schema of a child.
 * @returns A new object, or undefined where no child has a place in the settings: at a value field, a virtual group, and a list
 *   without a tuple.
 */
export function showChildren<Self extends FieldNodeRecord<Self>>(
  node: Self,
  own: Settings,
  read: (child: Self) => BlueprintSchema,
): Draft | undefined {
  const { children, behavior } = node;
  if (!children || behavior.type === NODE_TYPE_VIRTUAL) return undefined;
  const isList =
    behavior.type === SCHEMA_TYPE_ARRAY ||
    (behavior.type !== SCHEMA_TYPE_OBJECT && isArray(node.__value__));
  if (isList) return showTuple(children, own, read);
  if (!children.length && !node.blueprintNode.childEntries.length)
    return undefined;
  const properties: Record<string, BlueprintSchema> = {};
  for (const child of children)
    if (child.behavior.type !== NODE_TYPE_VIRTUAL)
      setDataProperty(properties, child.name, read(child));
  return { ...own, [SCHEMA_KEYWORD_PROPERTIES]: properties };
}

/** Show at each place of a tuple the row that is there. A place without one keeps what the list says of its next row. */
function showTuple<Self extends FieldNodeRecord<Self>>(
  children: readonly Self[],
  own: Settings,
  read: (child: Self) => BlueprintSchema,
): Draft | undefined {
  const keyword = readTupleKeyword(own);
  const places = own[keyword];
  if (!isArray(places) || !children.length) return undefined;
  const shown = places.slice();
  for (const child of children) {
    const position = Number(child.name);
    if (position < shown.length) shown[position] = read(child);
  }
  return { ...own, [keyword]: shown };
}
