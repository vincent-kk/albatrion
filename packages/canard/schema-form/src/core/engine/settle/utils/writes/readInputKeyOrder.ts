import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import { readObjectInputKeys } from './readObjectInputKeys';

/**
 * Order the own keys of one caller container the way the write recognizes them.
 * @param value - Plain object or array supplied by the caller
 * @param list - Whether the value is an array
 * @param templates - All templates this value can be written to, when known
 * @returns Each key once with all its candidate templates. An object branch uses the recognized
 * input keys, an array carries all item candidates at each index, and untemplated data uses own-key order.
 */
export function readInputKeyOrder(
  value: object,
  list: boolean,
  templates?: readonly BlueprintNode[],
): readonly (readonly [string, readonly BlueprintNode[] | undefined])[] {
  const branches = templates?.filter(({ strategy }) => strategy === 'branch');
  if (!list && branches?.length)
    return [...readObjectInputKeys(value, branches)];
  const own = Object.getOwnPropertyNames(value).filter(
    (key) => !list || key !== 'length',
  );
  return own.map(
    (key) =>
      [
        key,
        list && branches?.length
          ? branches.flatMap((branch) =>
              getItemEntries(branch, Number(key)).map(({ node }) => node),
            )
          : undefined,
      ] as const,
  );
}
