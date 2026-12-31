import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
  ARRAY_METHOD_REMOVE,
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';
import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import { ARRAY_VERB_CLEAR } from '../../../../../../structures/contract/constants/arrayVerb';
import type { ArrayVerb } from '../../../../../../structures/contract/types/calculator';

/**
 * Create the function that tells where an array verb took a place of the data. It follows the positions of the items and not the records
 * of their fields, because an item without a field moves as well, and one that comes under another declaration gets another record. A
 * place past the last item, which a longer list left, is gone: an added item starts without what was said of another one.
 * @param arrayPath - Address of the array.
 * @param verb - A verb that changed the array.
 * @param count - How many items the array had before.
 * @returns A function that gives the address of a place after the verb, the same one for a place that stays, or null for one that is gone.
 */
export function createItemPathMover(arrayPath: string, verb: ArrayVerb, count: number): (path: string) => string | null {
  const start = arrayPath.length + 1;
  return (path) => {
    if (!isDescendantPath(path, arrayPath)) return path;
    const end = path.indexOf('/', start);
    const name = path.slice(start, end < 0 ? undefined : end);
    const index = Number(name);
    if (!Number.isInteger(index) || String(index) !== name) return path;
    const next = moveIndex(verb, count, index);
    if (next === index) return path;
    return next === null ? null : arrayPath + '/' + next + (end < 0 ? '' : path.slice(end));
  };
}

/** The position of an item after a verb, or null for an item it takes away. */
function moveIndex(verb: ArrayVerb, count: number, index: number): number | null {
  if (index >= count || verb.kind === ARRAY_VERB_CLEAR) return null;
  if (verb.kind === ARRAY_METHOD_PUSH || verb.kind === ARRAY_METHOD_UPDATE) return index;
  if (verb.kind === ARRAY_METHOD_INSERT) return index < verb.index ? index : index + 1;
  const removed = verb.kind === ARRAY_METHOD_REMOVE ? verb.index : count - 1;
  return index === removed ? null : index > removed ? index - 1 : index;
}
