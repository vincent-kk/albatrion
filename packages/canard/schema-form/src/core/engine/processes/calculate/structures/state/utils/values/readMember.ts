import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

/**
 * Read one member of a written value.
 * @param value - The value.
 * @param step - A position or a name.
 * @returns The member, or undefined when the value has none.
 */
export function readMember(value: unknown, step: string | number): unknown {
  if (typeof step === 'number')
    return isArray(value) ? value[step] : undefined;
  return isPlainObject(value) ? getOwnProperty(value, step) : undefined;
}
