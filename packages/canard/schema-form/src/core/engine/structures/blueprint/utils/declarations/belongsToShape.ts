import { DECLARATION_SCOPE_NODE } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { SupplierFacts } from '../../types/supplierFacts';

/**
 * Tell whether a declaration belongs to a shape of its address: the shape itself, the target of its reference, and what
 * either states with `allOf`. A union branch inside the shape and all that stands in it do not.
 */
export const belongsToShape = ({
  scope,
  isShapePart,
}: Pick<SupplierFacts, 'scope' | 'isShapePart'>): boolean =>
  scope === DECLARATION_SCOPE_NODE || isShapePart === true;
