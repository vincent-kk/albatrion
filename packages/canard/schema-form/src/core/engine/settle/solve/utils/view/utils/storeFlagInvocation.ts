import { readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { InstanceId } from '../../../../types/address';
import type { ProjectedField } from '../../../types/projectedField';
import type { FlagAttempt } from '../FlagAttempt';
import type { FlagInvocation } from '../FlagInvocation';
import type { FlagReaderIndex } from '../FlagReaderIndex';

/**
 * Store coordinates and update only the real expression's reverse dependencies.
 * @param index - Current selected version's dependency recorder
 * @param instance - Occurrence receiving this flag
 * @param field - Current field whose facet supplied the invocation
 * @param invocation - Resolved call and its completed outcome
 * @returns A coordinate cell without a working projection or declaration reference.
 */
export function storeFlagInvocation(
  index: FlagReaderIndex, instance: InstanceId,
  field: Pick<ProjectedField, 'pointer' | 'facets'>, invocation: FlagInvocation,
): FlagAttempt {
  const { schemaPath, host, declaration, proof, context, first, reads } = invocation;
  const gathersSharedHost = host !== field.pointer;
  const stability = gathersSharedHost ? 'shared'
    : context ? 'context'
      : !proof || proof.reads.some(({ value }) => value !== null &&
          (typeof value === 'object' || typeof value === 'function')) ? 'opaque' : undefined;
  index.record(instance, host, reads, stability);
  const facet = field.facets.findIndex((candidate) => candidate === declaration);
  if (facet < 0) throw new Error('Missing invoked flag facet at ' + field.pointer);
  const control = readFormattedPointerSegment(schemaPath, -1);
  if (control === undefined) throw new Error('Missing invoked flag control at ' + schemaPath);
  return { facet, control, reports: first, proof };
}
