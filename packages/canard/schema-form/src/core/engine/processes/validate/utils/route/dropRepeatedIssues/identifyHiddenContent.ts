import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { identifyObject } from './identifyObject';

/**
 * Name the containers of a value whose content a fingerprint does not show in full: a symbol key, a key that is not
 * enumerable, a named key of a list or a hole in it. Two values with the same fingerprint are equal when this is equal too.
 * @param value - A value whose fingerprint was taken; other objects than lists and plain ones are compared by reference there
 * @returns The identities of those containers in one text, empty for plain data
 */
export const identifyHiddenContent = (value: unknown): string => {
  const identities: string[] = [];
  const seen = new Set<unknown>([value]);
  for (const current of seen) {
    if (!isArray(current) && !isPlainObject(current)) continue;
    if (hidesContent(current)) identities.push(identifyObject(current));
    for (const key of Object.keys(current)) seen.add(Reflect.get(current, key));
  }
  return identities.sort().join();
};

/** Whether the keys a fingerprint reads are not all that a container holds. */
const hidesContent = (container: object): boolean => {
  const { length } = Reflect.ownKeys(container);
  if (!isArray(container)) return length !== Object.keys(container).length;
  if (length !== container.length + 1) return true;
  for (let index = 0; index < container.length; index++)
    if (!hasOwnProperty(container, index)) return true;
  return false;
};
