import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import { statesType } from '../../declarations/recordAlternatives/statesType';
import { givesContainer } from '../givesContainer';
import { appliesWithin } from './appliesWithin';

/**
 * Tell whether a field can be an object or a list that one of its declarations gives (`givesContainer`): the types that apply
 * whenever that declaration does have to leave it. Only a container the field can have hides the kinds of its literals.
 * @param declarations - Every contribution to the slot.
 */
export const canHaveContainer = (
  declarations: readonly PropertyDeclaration[],
): boolean =>
  declarations.some((container) => {
    if (!givesContainer(container)) return false;
    let mask = foldAllowedTypes(container.ownTypes) & CONTAINER_KIND_MASK;
    for (const each of declarations)
      if (restricts(each, container)) mask &= foldAllowedTypes(each.ownTypes);
    return mask !== 0;
  });

/** Tell whether a declaration states a type that applies whenever another one does. */
const restricts = (
  each: PropertyDeclaration,
  other: PropertyDeclaration,
): boolean =>
  statesType(each) &&
  each.context === DECLARATION_CONTEXT_CONJUNCTION &&
  appliesWithin(each, other);
