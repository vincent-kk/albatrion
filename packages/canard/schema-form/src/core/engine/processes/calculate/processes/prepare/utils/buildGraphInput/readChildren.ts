import { isPlainObject } from '@winglet/common-utils/filter';

import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';

/**
 * Read what children a declaration without a `type` gives its field. Only such a one leaves open whether the field is a list or an
 * object (`readContainerFeature`), so the others are not asked.
 * @param schema - The authored schema, which states no `type`; `true` and `false` give none.
 * @returns Whether it gives rows and names, or undefined for neither.
 */
export function readChildren(
  schema: BlueprintSchema,
): ContributionInput['children'] {
  if (typeof schema !== 'object') return undefined;
  const { items, prefixItems, properties } = schema;
  const hasRows = items !== undefined || prefixItems !== undefined;
  const hasNames =
    isPlainObject(properties) && Object.keys(properties).length > 0;
  return hasRows || hasNames ? Object.freeze({ hasRows, hasNames }) : undefined;
}
