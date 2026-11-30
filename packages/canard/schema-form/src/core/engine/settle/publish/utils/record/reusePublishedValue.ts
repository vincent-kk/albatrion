import { sameValue } from '../../../../utils/compute/sameValue';
import { shareUnchangedEntries } from './shareUnchangedEntries';

/**
 * Apply publication's one identity rule: a value equal to one already published is that object.
 * Every reading publication hands to a consumer passes through here, so the same value read
 * twice is the same reference and an unchanged part of a changed value keeps its reference.
 * @param held - Values the record already publishes for this reading, the previous reading
 * first; later ones are values published in the same boundary, such as the record's `value`
 * for its `outputValue`
 * @param next - Value computed for this boundary; never mutated
 * @returns The first equal held value; otherwise `next` with the unchanged parts of the
 * previous reading shared
 */
export function reusePublishedValue(
  held: readonly unknown[],
  next: unknown,
): unknown {
  for (const value of held) if (sameValue(value, next)) return value;
  return shareUnchangedEntries(held[0], next);
}
