import { isArray } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../../../../../../structures/blueprint';
import { readTupleKeyword } from '../../../../schema/readTupleKeyword';

/**
 * Leave out of a comparison what the settings of a list say of the places that have a row, which shows itself there.
 * @param held - The settings the list shows until now.
 * @param next - Its new settings.
 * @param covered - The places that have a row.
 * @returns The new settings with the held ones at those places, for a comparison with the held settings alone.
 */
export function keepCoveredPlaces(
  held: EffectiveSchema,
  next: EffectiveSchema,
  covered: readonly number[],
): EffectiveSchema {
  if (typeof held.schema !== 'object' || typeof next.schema !== 'object')
    return next;
  const keyword = readTupleKeyword(next.schema);
  const before = held.schema[keyword];
  const places = next.schema[keyword];
  if (!covered.length || !isArray(before) || !isArray(places)) return next;
  const compared = places.map((place, at) =>
    covered.includes(at) && at < before.length ? before[at] : place,
  );
  return { ...next, schema: { ...next.schema, [keyword]: compared } };
}
