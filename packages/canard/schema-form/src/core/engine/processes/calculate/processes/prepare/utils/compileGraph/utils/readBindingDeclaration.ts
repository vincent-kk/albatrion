import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Identify a binding by the declaration that supplies it, including a rebound holder.
 * @param edge - The authored property or item edge.
 * @returns The root-relative authored address.
 */
export function readBindingDeclaration(edge: EdgeInput): string {
  if (edge.holder !== undefined) return edge.holder;
  for (const contribution of edge.contributions)
    if (contribution.role === DECLARATION_ROLE_DECLARATION)
      return contribution.schemaPath;
  return edge.shape.schemaPath;
}
