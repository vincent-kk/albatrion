import { isArray } from '@winglet/common-utils/filter';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import type { EffectiveSchemaFields } from '../../types/state';

/**
 * Put what each declaration adds to the shown `allOf` where the last way to the declaration is written, so that the list read
 * in order ends with the settings the schema shows.
 * @param current - The merged schema; changed.
 * @param authored - The declarations, each at its first way.
 * @param written - The same ones, each at its last way.
 * @param ends - How long the list was after each of the authored ones.
 */
export function moveJoinedPieces(
  current: EffectiveSchemaFields,
  authored: readonly PropertyDeclaration[],
  written: readonly PropertyDeclaration[],
  ends: readonly number[],
): void {
  const { allOf } = current;
  if (!isArray(allOf)) return;
  current.allOf = written.flatMap((declaration) => {
    const at = authored.indexOf(declaration);
    return allOf.slice(at ? ends[at - 1] : 0, ends[at]);
  });
  ownedSchemaValues.add(current.allOf);
}
