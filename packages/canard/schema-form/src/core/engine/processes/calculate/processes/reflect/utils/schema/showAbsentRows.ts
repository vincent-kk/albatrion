import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ITEMS,
  SCHEMA_KEYWORD_PREFIX_ITEMS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { EffectiveSchema } from '../../../../../../structures/blueprint';
import type {
  AbsentRows,
  SchemaSite,
} from '../../../../structures/contract/types/calculator';

/** The lists already shown, by their rows and their own settings, so that one selection shows one object. */
const shown = new WeakMap<
  AbsentRows,
  WeakMap<EffectiveSchema, EffectiveSchema>
>();

/**
 * Put the settings of the rows that are not there into the schema of their list.
 * @param list - The settings of the list, with the rows as its last declaration writes them
 * @param rows - The facts of the rows
 * @param read - Reads the effective schema of one row
 * @returns A schema with the keywords the list writes: `items` as a list of places is followed by `additionalItems`
 */
export function showAbsentRows(
  list: EffectiveSchema,
  rows: AbsentRows,
  read: (site: SchemaSite) => EffectiveSchema,
): EffectiveSchema {
  const { schema } = list;
  if (typeof schema !== 'object') return list;
  const byList = shown.get(rows) ?? new WeakMap();
  shown.set(rows, byList);
  const held = byList.get(list);
  if (held) return held;
  const [places, rest] = isArray(schema.items)
    ? [SCHEMA_KEYWORD_ITEMS, SCHEMA_KEYWORD_ADDITIONAL_ITEMS]
    : [SCHEMA_KEYWORD_PREFIX_ITEMS, SCHEMA_KEYWORD_ITEMS];
  const written = schema[places];
  const { sites, tupleLength } = rows;
  const tuple = sites
    .slice(0, tupleLength)
    .map((site, at) => {
      if (!site) return isArray(written) ? written[at] : undefined;
      return site.selections.length ? read(site).schema : undefined;
    })
    .filter((row) => row !== undefined);
  const repeated = sites[tupleLength];
  const effective: EffectiveSchema = Object.freeze({
    ...list,
    schema: Object.freeze({
      ...schema,
      ...(tuple.length > 0 && { [places]: Object.freeze(tuple) }),
      ...(repeated?.selections.length && { [rest]: read(repeated).schema }),
    }),
  });
  byList.set(list, effective);
  return effective;
}
