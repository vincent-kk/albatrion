import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { cutToNode } from '../../../../../../../../../foundations/utils/nodeIdentity/cutToNode';
import { isNullOnlyType } from '../../../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import type { ContributionInput, EdgeInput, Kind } from '../../../../../../../structures/contract/types/graphInput';
import { listNodeKinds } from '../../../../../../../structures/contract/utils/kinds/listNodeKinds';

/**
 * List the places that the type of a declaration has in the nodes that hold it, as the address is compiled (`collectSelectionRows`). Another
 * type that always applies can hide all of them. Null belongs to every place, so it has one of its own only in a node of null alone.
 * @param declaration - The declaration, or the copy that stands for its alternatives.
 * @param candidates - Every node of the address.
 * @returns For each place the kinds that the type has there, null only as the sole one.
 */
export const listPlacesOf = (
  { id, kinds }: ContributionInput,
  candidates: readonly EdgeInput[],
): readonly (readonly Kind[])[] => {
  const names = kinds?.names ?? [];
  return candidates
    .filter(({ contributions }) => contributions.some((held) => held.id === id))
    .flatMap(({ shape }): readonly (readonly Kind[])[] =>
      isNullOnlyType(shape.kinds)
        ? [names.filter((kind) => kind === SCHEMA_TYPE_NULL)]
        : listNodeKinds(shape.kinds).map((place) => cutToNode(names, place).filter((kind) => kind !== SCHEMA_TYPE_NULL)),
    )
    .filter((place) => place.length > 0);
};
