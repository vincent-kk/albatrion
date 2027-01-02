import { isArray } from '@winglet/common-utils/filter';

import type { Field, Result } from '../../../../__tests__/step-reference/types';
import type { InactiveStorageRow } from './inactiveStorageTypes';

/**
 * Read raw installed storage not owned by a currently live reference field.
 * @param fields - Reference-owned layout including retained slots.
 * @param result - Reference endpoint defining its live lifetimes.
 * @returns Inactive storage rows before any public listing projection.
 */
export function readReferenceInactiveStorage(
  fields: readonly Field[],
  result: Result,
): InactiveStorageRow[] {
  const live = new Set(
    [...result.readings.values()]
      .filter(({ isLive }) => isLive)
      .map(({ instance }) => instance),
  );
  const addresses = new Map<Field, (string | number)[]>();
  const rows: InactiveStorageRow[] = [];
  for (const field of fields) {
    const parent = field.parent && addresses.get(field.parent);
    if (field.parent && !parent)
      throw new Error('Missing reference storage parent at ' + field.path);
    const address = parent ? [...parent, field.itemIndex ?? field.name] : [];
    addresses.set(field, address);
    const { raw, itemCount, instance } = field.slot;
    if (live.has(instance) || (raw === undefined && itemCount === undefined))
      continue;
    if (itemCount !== undefined && !isArray(raw))
      throw new Error('Reference extent without a raw array at ' + field.path);
    rows.push({
      address,
      owner: field.template.schemaPath,
      value:
        itemCount !== undefined && isArray(raw)
          ? Object.fromEntries(Object.entries(raw))
          : raw,
      ...(itemCount !== undefined && { extent: itemCount }),
    });
  }
  return rows;
}
