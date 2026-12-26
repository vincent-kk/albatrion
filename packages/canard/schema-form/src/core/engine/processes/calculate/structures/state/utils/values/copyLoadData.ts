import { isPlainObject } from '@winglet/common-utils/filter';
import { setDataProperty } from '@winglet/common-utils/object';

import type { ModelValue } from '../../../contract/types/modelData';
import { isModelLeaf } from '../../../contract/utils/writes/isModelLeaf';

/** A container of the load data and its copy, whose entries are still to be copied. */
type OpenCopy = readonly [
  source: readonly unknown[] | Readonly<Record<string, unknown>>,
  copy: ModelValue[] | Record<string, ModelValue>,
];

/**
 * Copy load data as the original the form keeps for later resets: plain objects and arrays are copied, every own
 * enumerable key kept, a key supplied as `undefined` included; any other value is a leaf kept by reference. Data of
 * any depth is copied, because the copy is made before the depth limit is checked.
 * @param innerValue - The load data as the caller supplied it, acyclic (checked on entry).
 * @returns The copy, typed as the product types caller data copied on entry.
 */
export function copyLoadData(innerValue: unknown): ModelValue {
  const open: OpenCopy[] = [];
  const result = copyEntry(innerValue, open);
  for (let next = open.pop(); next; next = open.pop()) {
    const [source, copy] = next;
    if (!Array.isArray(copy))
      for (const [key, value] of Object.entries(source))
        setDataProperty(copy, key, copyEntry(value, open));
    else if (Array.isArray(source))
      source.forEach((item: unknown, position) => {
        copy[position] = copyEntry(item, open);
      });
  }
  return result;
}
/** Copy one value; a container is returned empty and listed in `open`. */
function copyEntry(value: unknown, open: OpenCopy[]): ModelValue {
  const isList = Array.isArray(value);
  if (!isList && !isPlainObject(value))
    return isModelLeaf(value) ? value : undefined;
  const copy = isList ? new Array<ModelValue>(value.length) : {};
  open.push([value, copy]);
  return copy;
}
