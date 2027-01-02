import { EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import {
  SCHEMA_KEYWORD_ADDITIONAL_ITEMS,
  SCHEMA_KEYWORD_ITEMS,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { EffectiveSchema } from '../../../../../../../structures/blueprint';
import type {
  AbsentRows,
  AbsentSite,
} from '../../../../../structures/contract/types/calculator';
import { readTupleKeyword } from '../readTupleKeyword';
import { joinWritten } from './joinWritten';

/** Settings of one field by keyword. */
type Settings = Readonly<Record<string, unknown>>;

/**
 * Show the rows of a list that are not there in the keywords the list writes: `items` as a list of places is followed by
 * `additionalItems`. A place that nothing declares stays empty before a declared one, so each row is shown where it stands; at the end
 * there is none.
 * @param schema - The settings of the list.
 * @param rows - The facts of the rows. A place without facts comes back to its definition and shows what is written.
 * @param declared - What the declarations of the list that apply write.
 * @param read - Reads the effective schema of a row.
 */
export function showRows(
  schema: Settings,
  { sites, tupleLength }: AbsentRows,
  declared: readonly Settings[],
  read: (site: AbsentSite) => EffectiveSchema,
): Settings {
  const show = (site: AbsentSite | null | undefined, at: number): unknown => {
    if (site === null) return undefined;
    if (!site) return joinWritten(declared.map((each) => readRow(each, at)));
    return site.selections.length ? read(site).schema : undefined;
  };
  const places = readTupleKeyword(schema);
  const shown = sites.map(show);
  const repeated = shown[tupleLength];
  const length =
    repeated === undefined
      ? shown.reduce<number>((end, row, at) => (row === undefined ? end : at + 1), 0)
      : tupleLength;
  const tuple = Array.from({ length }, (_, at) => shown[at] ?? EMPTY_OBJECT);
  return {
    ...(tuple.length > 0 && { [places]: Object.freeze(tuple) }),
    ...(repeated !== undefined && { [readRestKeyword(schema)]: repeated }),
  };
}

/** Name the keyword that states the rows behind a tuple, which depends on how the schema writes the tuple. */
const readRestKeyword = (schema: Settings) =>
  readTupleKeyword(schema) === SCHEMA_KEYWORD_ITEMS
    ? SCHEMA_KEYWORD_ADDITIONAL_ITEMS
    : SCHEMA_KEYWORD_ITEMS;

/** Read what one declaration writes about the row at a place. */
function readRow(schema: Settings, at: number): unknown {
  const tuple = schema[readTupleKeyword(schema)];
  const row =
    isArray(tuple) && at < tuple.length
      ? tuple[at]
      : schema[readRestKeyword(schema)];
  return isPlainObject(row) ? row : undefined;
}
