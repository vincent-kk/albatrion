import { isArray } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { readTupleKeyword } from './readTupleKeyword';

/** Settings of one field by keyword. */
type Settings = Readonly<Record<string, unknown>>;

/**
 * Put the schemas of the children that are there into the settings of their parent, for a node and for a handler alike.
 * @param own - The settings of the parent.
 * @param isList - Whether the children are rows.
 * @param children - The name and the schema of each child, in the order of the parent.
 * @returns A new object, or undefined for a list without a tuple, whose rows have no place in the settings. A place without a row
 *   keeps what the list says of its next one.
 */
export function showChildren(
  own: Settings,
  isList: boolean,
  children: readonly (readonly [name: string, schema: unknown])[],
): Record<string, unknown> | undefined {
  if (!isList) {
    const properties: Record<string, unknown> = {};
    for (const [name, schema] of children)
      setDataProperty(properties, name, schema);
    return { ...own, [SCHEMA_KEYWORD_PROPERTIES]: properties };
  }
  const keyword = readTupleKeyword(own);
  const places = own[keyword];
  if (!isArray(places) || !children.length) return undefined;
  const shown = places.slice();
  for (const [name, schema] of children)
    if (Number(name) < shown.length) shown[Number(name)] = schema;
  return { ...own, [keyword]: shown };
}
