import type { FieldPath } from '../../types/address';
import type { FieldSource } from '../../types/sourceState';

/**
 * Address a named property or one fold of a positioned child within a store.
 * @param path - Token path of the occurrence
 * @param template - Authored template that distinguishes positional folds
 * @param parentSlot - Stable binding of the enclosing occurrence
 * @returns Deterministic key, including for a place with no installed source
 */
export function sourceSlot(
  path: FieldPath,
  template: FieldSource['template'],
  parentSlot?: string,
): string {
  const token = path.at(-1);
  return token === undefined
    ? ''
    : `${parentSlot}/${JSON.stringify(typeof token === 'number' ? [token, template] : token)}`;
}
