import { isArray } from '@winglet/common-utils/filter';

import { readTupleKeyword } from '../readTupleKeyword';

/**
 * Leave out the tuple that a list writes, of which no place is declared now.
 * @param schema - The settings of the list.
 * @returns The same object where it writes no tuple.
 */
export const omitTuple = (
  schema: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> => {
  const keyword = readTupleKeyword(schema);
  if (!isArray(schema[keyword])) return schema;
  const { [keyword]: _tuple, ...settings } = schema;
  return settings;
};
