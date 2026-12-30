import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { statesType } from '../../declarations/recordAlternatives/statesType';
import { givesContainer } from '../givesContainer';
import { appliesWithOneOf } from './appliesWithOneOf';

/** The kinds that have children. */
const CONTAINERS: readonly ContainerKind[] = [
  SCHEMA_TYPE_OBJECT,
  SCHEMA_TYPE_ARRAY,
];

/**
 * Tell whether a field can be an object or a list that one of its declarations gives (`givesContainer`): on some way to that
 * declaration no type that applies with it leaves the container out. Only a container the field can have hides the kinds of its
 * literals.
 * @param declarations - Every contribution to the slot.
 */
export const canHaveContainer = (
  declarations: readonly PropertyDeclaration[],
): boolean =>
  CONTAINERS.some((container) => {
    const givers = declarations.filter(
      (each) => givesContainer(each) && each.ownTypes?.includes(container),
    );
    if (givers.length === 0) return false;
    const excluding = declarations.filter(
      (each) =>
        statesType(each) &&
        each.context === DECLARATION_CONTEXT_CONJUNCTION &&
        !each.ownTypes?.includes(container),
    );
    return givers.some((each) => !appliesWithOneOf(each, excluding));
  });
