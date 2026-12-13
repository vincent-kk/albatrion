import { readExit } from './readExit';
import { isArray } from '@winglet/common-utils/filter';
import type { Form } from '../../../types/form';
import { isRecord } from '../../../utils/values/isRecord';
import { readOwnKey } from '../../../utils/values/readOwnKey';

/**
 * Read a departing field's inherited portion without installing it.
 * @param form - The form holding the selected departure settings.
 * @param owner - The closest departing field with its own setting.
 * @param path - Relative keys in reverse order.
 * @param replacements - Defined registered resolver results.
 * @returns Its replacement at the address, or undefined for a clear or missing portion.
 */
export function readDepartureSource(form: Form, owner: number, path: readonly string[], replacements: ReadonlyMap<number, unknown> | undefined): unknown {
  const exit = readExit(form, owner);
  if (exit.unset === true) return undefined;
  let value = replacements?.has(owner) ? replacements.get(owner) : exit.inactiveValue;
  for (let index = path.length - 1; index >= 0; index--) {
    if (isArray(value)) value = value[Number(path[index])];
    else if (isRecord(value)) value = readOwnKey(value, path[index]);
    else return undefined;
  }
  return value;
}
