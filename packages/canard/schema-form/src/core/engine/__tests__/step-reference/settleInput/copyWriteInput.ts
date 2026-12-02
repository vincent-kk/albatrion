import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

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
  template: Template | undefined,
  active = new Set<object>(),
): Value {
  if (isArray(value)) {
    if (active.has(value)) return CYCLIC_WRITE_INPUT;
    active.add(value);
    const copy = new Array<Value>(value.length);
    for (let index = 0; index < value.length; index++) {
      if (!hasOwnProperty(value, index)) continue;
      const item = copyWriteInput(
        value[index],
        template && arrayItemTemplate(template, index),
        active,
      );
      if (item === CYCLIC_WRITE_INPUT) return item;
      copy[index] = item;
    }
    active.delete(value);
    return copy;
  }
  if (!isRecord(value)) return value;
  if (active.has(value)) return CYCLIC_WRITE_INPUT;
  active.add(value);
  const entries: [string, Value][] = [];
  for (const name of Object.getOwnPropertyNames(value)) {
    const property = Object.getOwnPropertyDescriptor(value, name);
    const child = template?.properties.get(name);
    if (!child && !property?.enumerable) continue;
    const item = copyWriteInput(Reflect.get(value, name), child, active);
    if (item === CYCLIC_WRITE_INPUT) return item;
    entries.push([name, item]);
  }
  active.delete(value);
  return Object.fromEntries(entries);
}
