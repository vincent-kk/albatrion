import { isArray } from '@winglet/common-utils/filter';

import { arrayItemTemplate } from '../arrayItemTemplate';
import { isRecord } from '../isRecord';
import type { Template, Value } from '../types';

/**
 * Copy the input keys a write can address, including declared hidden keys.
 * @param value - Caller or rule input before comparison.
 * @param template - Schema for the target, absent for opaque data.
 * @returns Owned containers containing declared own keys and enumerable extras, with opaque values kept as given.
 */
export function copyWriteInput(
  value: Value,
  template: Template | undefined,
): Value {
  if (isArray(value))
    return value.map((item, index) =>
      copyWriteInput(item, template && arrayItemTemplate(template, index)),
    );
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.getOwnPropertyNames(value).flatMap((name) => {
      const property = Object.getOwnPropertyDescriptor(value, name);
      const child = template?.properties.get(name);
      if (!child && !property?.enumerable) return [];
      return [[name, copyWriteInput(Reflect.get(value, name), child)]];
    }),
  );
}
