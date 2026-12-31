import { isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';

/**
 * Read what children a declaration gives its field. Where the types leave open whether the field is a list or an object the value
 * chooses (`layOutByValue`), and what a type hides keeps its part of a loaded value (`givesContents`). `items: false` forbids rows and gives
 * none.
 * @param schema - The authored schema of a declaration that writes rows or names.
 * @returns Whether it gives rows and names, or undefined for neither.
 */
export function readChildren(
  { items, prefixItems, properties }: Exclude<BlueprintSchema, boolean>,
): ContributionInput['children'] {
  const hasRows =
    (items !== undefined && items !== false) || prefixItems !== undefined;
  const hasNames =
    isPlainObject(properties) && Object.keys(properties).length > 0;
  return hasRows || hasNames ? Object.freeze({ hasRows, hasNames }) : undefined;
}
