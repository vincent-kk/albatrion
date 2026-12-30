import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Note that what a field shows changed, for the ancestors whose `jsonSchema` was put together from it. The way up ends at one
 * that holds nothing or is stale already: nothing above it can be up to date.
 * @param node - The record whose own settings or children changed.
 */
export function markJsonSchemaStale<Self extends FieldNodeRecord<Self>>(
  node: Self,
): void {
  node.__isJsonSchemaStale__ = true;
  let above = node.__parent__;
  while (above && above.__jsonSchema__ !== undefined && !above.__isJsonSchemaStale__) {
    above.__isJsonSchemaStale__ = true;
    above = above.__parent__;
  }
}
