import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import { setDataProperty } from '@winglet/common-utils/object';

import { arrayItemTemplate } from '../arrayItemTemplate';
import { isRecord } from '../isRecord';
import type { Template, Value } from '../types';

/** A recognized edge leads back to an ancestor of the input container. */
export const CYCLIC_WRITE_INPUT = Symbol('cyclic write input');

/**
 * Copy the input keys a write can address, including declared hidden keys.
 * @param value - Caller or rule input before comparison.
 * @param template - Schema for the target, absent for opaque data.
 * @param active - Ancestors along the current recognized path, excluding siblings.
 * @returns Owned containers with preserved leaves, or the cycle sentinel for the whole input.
 */
export function copyWriteInput(
  value: Value,
  template?: Template,
  active?: Set<object>,
): Value {
  const list = isArray(value);
  if (!list && !isRecord(value)) return value;
  const ancestors = active ?? new Set<object>();
  if (ancestors.has(value)) return CYCLIC_WRITE_INPUT;
  ancestors.add(value);
  if (list) {
    const copy = new Array<Value>(value.length);
    for (let index = 0; index < value.length; index++) {
      if (!hasOwnProperty(value, index)) continue;
      const item = copyWriteInput(
        value[index],
        template && arrayItemTemplate(template, index),
        ancestors,
      );
      if (item === CYCLIC_WRITE_INPUT) return item;
      copy[index] = item;
    }
    ancestors.delete(value);
    return copy;
  }
  const copy: Record<string, Value> = {};
  const keys = template
    ? Object.getOwnPropertyNames(value)
    : Object.keys(value);
  for (const name of keys) {
    const child = template?.properties.get(name);
    if (
      template &&
      !child &&
      !Object.getOwnPropertyDescriptor(value, name)?.enumerable
    )
      continue;
    const item = copyWriteInput(value[name], child, ancestors);
    if (item === CYCLIC_WRITE_INPUT) return item;
    if (name === '__proto__') setDataProperty(copy, name, item);
    else copy[name] = item;
  }
  ancestors.delete(value);
  return copy;
}
