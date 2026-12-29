import { DECLARATION_ROLE_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';

import type { SupplierFacts } from '../../types/supplierFacts';

/** Tell a declaration that is a shape of its address: it declares the field, and not only the values of a tag. */
export const isShape = ({ role, isAdmissionOnly }: SupplierFacts): boolean =>
  role === DECLARATION_ROLE_DECLARATION && !isAdmissionOnly;
