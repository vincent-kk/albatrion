import { compileSchema } from '../compileSchema';
import { restoreUnionSources } from '../restoreUnionSources';
import type { Result, Schema } from '../types';

/**
 * Construct the fixture runner's fresh-load input using the reference's live raw union sources.
 * @param schema - Schema that owns the committed readings.
 * @param result - Final sequential commit.
 * @returns A copy of live output with projected union values replaced by sources.
 */
export function freshSource(schema: Schema, result: Result): unknown {
  return restoreUnionSources(compileSchema(schema), result).value;
}
