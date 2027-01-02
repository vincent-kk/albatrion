import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
  ARRAY_METHOD_REMOVE,
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import { ARRAY_VERB_CLEAR } from '../../../../../structures/contract/constants/arrayVerb';
import type { ArrayVerb } from '../../../../../structures/contract/types/calculator';

/**
 * Find where an array verb takes an item.
 * @param verb - The verb, which changed the array.
 * @param itemCount - How many items the array had before.
 * @param index - The position before. One past the last item, which a longer list left, is gone, so that an added item starts without
 *   what was said of another one.
 * @returns The position after the verb, or undefined for an item that is gone.
 */
export function moveItemIndex(verb: ArrayVerb, itemCount: number, index: number): number | undefined {
  if (index >= itemCount || verb.kind === ARRAY_VERB_CLEAR) return undefined;
  if (verb.kind === ARRAY_METHOD_PUSH || verb.kind === ARRAY_METHOD_UPDATE) return index;
  if (verb.kind === ARRAY_METHOD_INSERT) return index < verb.index ? index : index + 1;
  const removed = verb.kind === ARRAY_METHOD_REMOVE ? verb.index : itemCount - 1;
  if (index === removed) return undefined;
  return index < removed ? index : index - 1;
}
