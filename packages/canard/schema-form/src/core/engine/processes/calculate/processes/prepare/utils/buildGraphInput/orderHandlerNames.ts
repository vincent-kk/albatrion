import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type {
  HandlerOrder,
  HandlerPlace,
} from '../../../../structures/contract/types/handlerOrder';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';

/**
 * Number the child names of an object in the order of the model: by the rank of the name in its own `properties`, and at one
 * rank the target of a `$ref` before its place, in their own names as in those of their fragments: the more references lead
 * to a declaration, the earlier it goes.
 * @param contributions - Every contribution to the object.
 * @returns The places of each name, or undefined when one declaration gives all names and the layout has this order already.
 */
export function orderHandlerNames(
  contributions: readonly ContributionInput[],
): HandlerOrder | undefined {
  let count = 0;
  const names = contributions.flatMap((owner) => {
    const [own] = readOwnDeclarations([owner]);
    const schema = own?.schema;
    if (typeof schema !== 'object' || !schema.properties) return [];
    count++;
    return Object.keys(schema.properties).map((name, index) => ({
      name,
      owner,
      index,
      references: owner.referencePriority?.referenceDepths ?? EMPTY_ARRAY,
      rank: [...own.order, 0, index],
    }));
  });
  if (count < 2) return undefined;
  names.sort(
    (left, right) =>
      compareNumberLists(left.rank, right.rank) ||
      compareNumberLists(right.references, left.references),
  );
  const places = new Map<string, HandlerPlace[]>();
  names.forEach(({ name, owner, index }, place) => {
    const known = places.get(name);
    if (known) known.push({ owner, index, place });
    else places.set(name, [{ owner, index, place }]);
  });
  return places;
}
