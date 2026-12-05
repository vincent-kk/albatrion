import type { FieldPath } from '../../types/address';
import type { FieldSource } from '../../types/sourceState';

/**
 * Address one property or aligned array position within its owner.
 * @param path - Token path of the occurrence
 * @param template - Authored template supplied by the source lookup contract
 * @param parentSlot - Stable binding of the enclosing occurrence
 * @returns Deterministic key, including for a place with no installed source
 */
export function sourceSlot(
  path: FieldPath,
  _template: FieldSource['template'],
  parentSlot?: string,
): string {
  const token = path.at(-1);
  return token === undefined ? '' : `${parentSlot}/${JSON.stringify(token)}`;
}
