import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { statesType } from '../../declarations/recordAlternatives/statesType';

/**
 * List the declarations whose stated type leaves a container out while they apply.
 * @param declarations - Every contribution to a slot.
 * @param container - The container.
 */
export const listExcluding = (
  declarations: readonly PropertyDeclaration[],
  container: ContainerKind,
): readonly PropertyDeclaration[] =>
  declarations.filter(
    (each) =>
      statesType(each) &&
      each.context === DECLARATION_CONTEXT_CONJUNCTION &&
      !each.ownTypes?.includes(container),
  );
