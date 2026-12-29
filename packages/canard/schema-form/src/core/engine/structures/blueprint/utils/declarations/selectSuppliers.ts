import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { SupplierFacts } from '../../types/supplierFacts';
import { isShape } from './isShape';

/**
 * Select the declarations that supply settings at one address: every conjunction, and the sole shape together with the
 * targets of its reference, when there is only one shape. The target of a reference belongs to the shape that names it; it is
 * no shape of its own.
 * @param declarations - The declarations that apply, in any form.
 * @param readFacts - Reads the facts of one.
 * @returns The suppliers, in the same order.
 */
export function selectSuppliers<Declaration>(
  declarations: readonly Declaration[],
  readFacts: (declaration: Declaration) => SupplierFacts,
): readonly Declaration[] {
  const facts = declarations.map(readFacts);
  const isSole = facts.filter(isShape).length === 1;
  return declarations.filter((_, index) => {
    const { isAdmissionOnly, context, scope } = facts[index];
    if (isAdmissionOnly) return false;
    return (
      context === DECLARATION_CONTEXT_CONJUNCTION ||
      (isSole && scope === DECLARATION_SCOPE_NODE)
    );
  });
}
