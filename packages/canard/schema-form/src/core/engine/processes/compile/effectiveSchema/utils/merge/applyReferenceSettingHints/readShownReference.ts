import type { Optional } from '@aileron/declare';

import type { PropertyDeclaration } from '../../../../../../structures/blueprint';

/**
 * Read the `$ref` that belongs to the settings a field shows.
 * @param ordered - The declarations in the order in which their settings replace each other.
 * @returns The one of the last declaration that refers to a definition; where that definition refers on, the one that leads to the
 *   last definition. Undefined where no declaration refers to one.
 */
export function readShownReference(
  ordered: readonly PropertyDeclaration[],
): Optional<string> {
  for (let index = ordered.length - 1; index >= 0; index--) {
    const { schema, lastReference } = ordered[index];
    if (typeof schema === 'object' && typeof schema.$ref === 'string')
      return lastReference ?? schema.$ref;
  }
  return undefined;
}
