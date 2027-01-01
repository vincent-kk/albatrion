import { DECLARATION_ROLE_OVERLAY } from '../../../../foundations/constants/declaration';
import type { PropertyDeclaration } from '../../types/node';
import { findKindSource } from './findKindSource';

/**
 * Find the declaration that decides the node (`findKindSource`). The type of a piece inside an open alternative narrows only that
 * one, unless another way brings the piece as well.
 * @param declarations - The declarations that apply, in the order in which they are asked.
 */
export const findTypedDeclaration = (
  declarations: readonly PropertyDeclaration[],
): PropertyDeclaration | undefined =>
  findKindSource(declarations, ({ ownTypes, within, schema, role }) =>
    ownTypes === undefined || (within && !within.includes(undefined))
      ? undefined
      : {
          names: ownTypes,
          isStated: typeof schema === 'object' && schema.type !== undefined,
          isOverlay: role === DECLARATION_ROLE_OVERLAY,
        },
  );
