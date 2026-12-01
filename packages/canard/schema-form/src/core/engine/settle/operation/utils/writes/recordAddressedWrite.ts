import { isPlainObject } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { Write } from '../../../types/write';

/**
 * Describe the addressed target and the children a merge explicitly names.
 * @param addresses - Member's accumulated scopes, with true covering a subtree.
 * @param path - Resolved data address, after expanding virtual writes.
 * @param value - Write payload, including an explicit clear.
 * @param mode - How the write interprets omitted keys.
 */
export function recordAddressedWrite(
  addresses: Map<string, boolean>,
  path: FieldPath,
  value: ModelValue,
  mode: Write['mode'],
): void {
  const pointer = joinPointer(path.map(String));
  if (addresses.get(pointer)) return;
  if (
    mode !== 'merge' ||
    !isPlainObject<Readonly<Record<string, ModelValue>>>(value)
  ) {
    addresses.set(pointer, true);
    return;
  }
  addresses.set(pointer, false);
  for (const key of Object.getOwnPropertyNames(value))
    recordAddressedWrite(addresses, [...path, key], value[key], mode);
}
