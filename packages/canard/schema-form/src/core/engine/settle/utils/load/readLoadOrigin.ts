import { isArray } from '@winglet/common-utils/filter';

import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { OriginalLayout } from '../../types/originalLayout';
import { readPathValue } from '../readings/readPathValue';

/**
 * Follow an occurrence's route through its current positional alignment.
 * @param data - Unchanged data supplied to the latest form load.
 * @param layout - Positional changes committed since the load.
 * @param path - Storage address, with number tokens for array positions.
 * @param isPointer - Decode retired public pointer tokens from the previous data and layout.
 * @returns Original value of the target and the alignment below that target.
 */
export function readLoadOrigin(
  data: ModelValue,
  layout: OriginalLayout | undefined,
  path: FieldPath,
  isPointer = false,
): { value: ModelValue; layout: OriginalLayout | undefined } {
  let value = data;
  for (const name of path) {
    const token =
      isPointer &&
      typeof name === 'string' &&
      (layout?.items !== undefined || isArray(value)) &&
      /^(0|[1-9][0-9]*)$/.test(name)
        ? Number(name)
        : name;
    value =
      typeof token === 'number' && layout?.items !== undefined
        ? layout.items[token]
        : readPathValue(value, [token]);
    layout = layout?.children?.get(token);
  }
  return { value, layout };
}
