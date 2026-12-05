import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../types/projectedField';
import type { FlagAttempt } from '../FlagAttempt';

/**
 * Restore a flag's host and declaration at an occurrence's selected facet.
 * @param field - Current pointer and ordered selected facets
 * @param cell - Compact coordinate of this expression
 * @returns The dynamically bound invocation address and declaration.
 */
export function resolveFlagInvocation(field: Pick<ProjectedField, 'pointer' | 'facets'>, cell: FlagAttempt) {
  const declaration = field.facets[cell.facet];
  if (!declaration) throw new Error('Missing selected flag facet at ' + field.pointer);
  return {
    schemaPath: appendSegment(appendSegment(declaration.schemaPath, 'controls'), cell.control),
    host: declaration.controlHost ?? field.pointer,
    declaration,
    proof: cell.proof,
  };
}
