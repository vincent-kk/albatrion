import { isArray } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PROPERTIES,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type {
  AbsentFields,
  AbsentRows,
  AbsentSite,
} from '../../../../structures/contract/types/calculator';
import { readTupleKeyword } from './readTupleKeyword';

/** What was shown already, by the facts below a field and its own settings, so that one selection shows one object. */
const shown = new WeakMap<object, WeakMap<EffectiveSchema, EffectiveSchema>>();

/** Settings of one field by keyword. */
type Settings = Readonly<Record<string, unknown>>;

/**
 * Put the settings of what is not there into the schema around it: the rows of a list, and the fields of an object in such a row.
 * @param own - The settings of the field, with what lies below as its last declaration writes it
 * @param site - The facts of the field
 * @param read - Reads the effective schema of what lies below
 * @returns The schema with the keywords the field writes
 */
export function showAbsentContents(
  own: EffectiveSchema,
  { absentRows, absentFields }: AbsentSite,
  read: (site: AbsentSite) => EffectiveSchema,
): EffectiveSchema {
  const { schema } = own;
  const contents = absentRows ?? absentFields;
  if (typeof schema !== 'object' || !contents) return own;
  const byOwn = shown.get(contents) ?? new WeakMap();
  shown.set(contents, byOwn);
  const held = byOwn.get(own);
  if (held) return held;
  const effective: EffectiveSchema = Object.freeze({
    ...own,
    schema: Object.freeze({
      ...schema,
      ...(absentRows && showRows(schema, absentRows, read)),
      ...(absentFields && showFields(schema, absentFields, read)),
    }),
  });
  byOwn.set(own, effective);
  return effective;
}

/** Show the rows in the keywords the list writes: `items` as a list of places is followed by `additionalItems`. */
function showRows(
  schema: Settings,
  { sites, tupleLength }: AbsentRows,
  read: (site: AbsentSite) => EffectiveSchema,
): Settings {
  const places = readTupleKeyword(schema);
  const rest =
    places === SCHEMA_KEYWORD_ITEMS
      ? SCHEMA_KEYWORD_ADDITIONAL_ITEMS
      : SCHEMA_KEYWORD_ITEMS;
  const written = schema[places];
  const tuple = sites
    .slice(0, tupleLength)
    .map((site, at) => {
      if (!site) return isArray(written) ? written[at] : undefined;
      return site.selections.length ? read(site).schema : undefined;
    })
    .filter((row) => row !== undefined);
  const repeated = sites[tupleLength];
  return {
    ...(tuple.length > 0 && { [places]: Object.freeze(tuple) }),
    ...(repeated?.selections.length && { [rest]: read(repeated).schema }),
  };
}

/** Show the fields that every row has. An object that writes none and has none shows none. */
function showFields(
  schema: Settings,
  { names, sites }: AbsentFields,
  read: (site: AbsentSite) => EffectiveSchema,
): Settings {
  if (!names.length && !(SCHEMA_KEYWORD_PROPERTIES in schema)) return {};
  const properties: Record<string, unknown> = {};
  names.forEach((name, at) =>
    setDataProperty(properties, name, read(sites[at]).schema),
  );
  return { [SCHEMA_KEYWORD_PROPERTIES]: Object.freeze(properties) };
}
