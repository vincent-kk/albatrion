import { isArray } from '@winglet/common-utils/filter';

import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { sameList } from '../../../../../../../foundations/utils/compute/sameList';
import type { BlueprintSchema } from '../../../../../../../structures/blueprint';
import { readTupleKeyword } from '../../schema/readTupleKeyword';

/**
 * Keep what was shown before where nothing in it differs. Only the entries themselves are compared, by identity: a child
 * decides whether its own schema is another one.
 * @param previous - What the field showed last.
 * @param next - What it shows now, made for this call.
 * @returns `previous`, or `next` with the containers of the children that did not change; frozen.
 */
export function keepSameEntries(
  previous: BlueprintSchema | undefined,
  next: Record<string, unknown>,
): BlueprintSchema {
  const before = typeof previous === 'object' ? previous : undefined;
  for (const keyword of [SCHEMA_KEYWORD_PROPERTIES, readTupleKeyword(next)]) {
    const entries = next[keyword];
    if (typeof entries !== 'object' || entries === null) continue;
    next[keyword] = isSame(before?.[keyword], entries)
      ? before?.[keyword]
      : Object.freeze(entries);
  }
  return before && isSame(before, next) ? before : Object.freeze(next);
}

/** Tell whether two objects or lists hold the same entries in the same order. */
function isSame(previous: unknown, next: object): boolean {
  if (previous === next) return true;
  if (isArray(next)) return isArray(previous) && sameList(previous, next);
  if (!isObjectRecord(previous) || !isObjectRecord(next)) return false;
  const keys = Object.keys(next);
  for (const key of keys) if (previous[key] !== next[key]) return false;
  return sameList(Object.keys(previous), keys);
}

/** Narrow an object that is read by its keys. */
const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !isArray(value);
