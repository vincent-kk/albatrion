import { isArray } from '@winglet/common-utils/filter';

import { readInputObjectKeys } from '../../../../../../structures/state/utils/values/readInputObjectKeys';
import type { InputField } from '../../../types/inputField';

/**
 * Enumerate one container's recognized own keys and their field declarations. The first declaration of a name is enough:
 * only the order of the copied keys follows it, and the installation lays them out again by the declaration that applies.
 * @param source - The handler's array or plain object.
 * @param field - Its validated graph field, when declared.
 * @returns Keys in declaration order followed by enumerable extras, or own array indices.
 */
export function* readInjectionInputKeys(
  source: object,
  field?: InputField,
): IterableIterator<readonly [string, InputField?]> {
  const [graph, local] = field ?? [undefined, 0];
  if (isArray(source)) {
    const items = graph;
    for (const key of Object.getOwnPropertyNames(source)) {
      const index = Number(key);
      if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= source.length ||
        String(index) !== key
      )
        continue;
      const item = items?.prefix[local]?.[index] ?? items?.template[local];
      yield [key, item ? [item, 0] : undefined];
    }
    return;
  }
  const region = graph?.propertyRegions?.get(local);
  const layout = region ?? graph;
  const at = region ? 0 : local;
  const declared = layout?.childByKey[at];
  for (const key of readInputObjectKeys(source, declared)) {
    const child = declared?.get(key)?.[0];
    yield child === undefined ? [key] : [key, [layout!, child]];
  }
}
