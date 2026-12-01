import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { getItemEntries } from '../../../blueprint';
import type { BlueprintNode } from '../../../blueprint';
import { readObjectInputKeys } from './readObjectInputKeys';

/**
 * Order the own keys of one caller container the way the write recognizes them.
 * @param value - Plain object or array supplied by the caller
 * @param list - Whether the value is an array
 * @param templates - All templates this value can be written to, when known
 * @returns Each recognized key once with all its candidate templates. Objects recognize
 * declared own keys and enumerable extras, including when no template declares any keys.
 * Arrays carry all item candidates at each own index.
 */
export function readInputKeyOrder(
  value: object,
  list: boolean,
  templates?: readonly BlueprintNode[],
): readonly (readonly [string, readonly BlueprintNode[] | undefined])[] {
  const branches = templates?.filter(({ strategy }) => strategy === 'branch');
  if (!list) return [...readObjectInputKeys(value, branches ?? EMPTY_ARRAY)];
  const own = Object.getOwnPropertyNames(value).filter(
    (key) => key !== 'length',
  );
  return own.map(
    (key) =>
      [
        key,
        branches?.length
          ? branches.flatMap((branch) =>
              getItemEntries(branch, Number(key)).map(({ node }) => node),
            )
          : undefined,
      ] as const,
  );
}
