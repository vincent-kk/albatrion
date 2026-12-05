import { isPlainValueObject } from '../../../../../utils/readings/isPlainValueObject';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import { PageVersion } from '../../../checkpoint/PageVersion';
import type { CompoundValuePages } from '../CompoundValuePages';
import { hasSameCompoundKeys } from './hasSameCompoundKeys';
import { readCompoundKey } from './readCompoundKey';

/**
 * Reconcile a newly observed reference with immutable content pages.
 * @param value - Exact current reference supplied by native projection or source reconstruction
 * @param before - Prior content coordinates at this address, when available
 * @returns Pages shared for equal content, or absence for an opaque reference.
 */
export function buildCompoundValuePages(
  value: object, before?: CompoundValuePages,
): CompoundValuePages | undefined {
  const isArray = Array.isArray(value);
  if (!isArray && !isPlainValueObject(value)) return undefined;
  const order = isArray ? undefined : Reflect.ownKeys(value);
  const width = isArray ? value.length : order?.length ?? 0;
  const prior = before?.isArray === isArray && before.width === width &&
    (isArray || hasSameCompoundKeys(value, before)) ? before : undefined;
  const presence = prior?.presence ?? new PageVersion<PropertyKey>();
  const values = prior?.values ?? new PageVersion<unknown>();
  let presenceEdit;
  let valuesEdit;
  for (let ordinal = 0; ordinal < width; ordinal++) {
    const oldKey = presence.read(ordinal);
    const key = !isArray && prior ? oldKey : readCompoundKey(value, ordinal, order);
    if (key !== oldKey)
      (presenceEdit ??= presence.edit()).write(ordinal, key);
    const child: unknown = key === undefined ? undefined : Reflect.get(value, key);
    if (!sameModelValue(values.read(ordinal), child))
      (valuesEdit ??= values.edit()).write(ordinal, child);
  }
  return {
    isArray, width, order,
    presence: presenceEdit?.seal() ?? presence,
    values: valuesEdit?.seal() ?? values,
  };
}
