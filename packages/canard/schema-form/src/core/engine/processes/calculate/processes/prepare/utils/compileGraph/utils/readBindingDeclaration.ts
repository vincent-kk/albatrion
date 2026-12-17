import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Identify a binding by the declaration that supplies it, including a rebound holder (MODEL 287).
 * @param edge - The authored property or item edge.
 * @returns The root-relative authored address.
 */
export function readBindingDeclaration(edge: EdgeInput): string {
  return edge.holder ?? edge.contributions.find(({ role }) => role === DECLARATION_ROLE_DECLARATION)?.schemaPath ?? edge.shape.schemaPath;
}
