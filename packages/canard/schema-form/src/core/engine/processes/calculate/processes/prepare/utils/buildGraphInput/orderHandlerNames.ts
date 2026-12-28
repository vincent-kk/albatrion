import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type {
  HandlerOrder,
  HandlerPlace,
} from '../../../../structures/contract/types/handlerOrder';
import { readOwnDeclarations } from '../../../../structures/contract/utils/declarations/readOwnDeclarations';

/**
 * Number the child names of an object in the order of the model: by the rank of the name in its own `properties`, and at one
 * rank the target of a `$ref` before its place. A target is collected after its place, so the later declaration goes first.
 * @param contributions - Every contribution to the object.
 * @returns The places of each name, or undefined when one declaration gives all names and the layout has this order already.
 */
export function orderHandlerNames(
  contributions: readonly ContributionInput[],
): HandlerOrder | undefined {
  const owners = contributions.filter((owner) => {
    const [own] = readOwnDeclarations([owner]);
    return own && typeof own.schema === 'object' && own.schema.properties;
  });
  if (owners.length < 2) return undefined;
  const names = owners.flatMap((owner) => {
    const { id, order, schema } = owner.authored.declaration;
    const { properties } = schema as { properties: object };
    return Object.keys(properties).map((name, index) => ({
      name,
      owner,
      id,
      rank: [...order, 0, index],
    }));
  });
  names.sort(
    (left, right) =>
      compareNumberLists(left.rank, right.rank) || right.id - left.id,
  );
  const places = new Map<string, HandlerPlace[]>();
  names.forEach(({ name, owner }, place) => {
    const known = places.get(name);
    if (known) known.push({ owner, place });
    else places.set(name, [{ owner, place }]);
  });
  return places;
}
