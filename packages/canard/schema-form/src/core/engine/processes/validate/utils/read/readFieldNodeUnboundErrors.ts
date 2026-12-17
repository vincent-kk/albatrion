import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord, FieldNodeRuntime } from '../../../../structures/record';
import { verifyTrace } from '../../../../foundations/utils/trace/verifyTrace';
import type { ValidationIssue } from '../../types/issue';

/**
 * Read the combined unbound issues for a live or departed occurrence.
 * @param node - Occurrence whose unbound errors are requested.
 * @returns External issues followed by validator issues, with a stable reference.
 */
export const readFieldNodeUnboundErrors = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): readonly ValidationIssue[] => {
  if (node.isDetached)
    return node.__detachedReads__?.unboundErrors ?? EMPTY_ARRAY;
  const runtime = node.runtime;
  const external = runtime.unboundExternalErrors?.get(node);
  const validation = runtime.unboundValidationErrors?.get(node);
  if (!external?.length) return validation?.length ? validation : EMPTY_ARRAY;
  if (!validation?.length) return external;
  const cached = runtime.combinedUnboundErrors?.get(node);
  if (
    cached &&
    verifyTrace([cached.external, cached.validation], [external, validation])
  )
    return cached.errors;
  const errors = [...external, ...validation];
  const combined: NonNullable<FieldNodeRuntime<Self>['combinedUnboundErrors']> =
    (runtime.combinedUnboundErrors ??= new Map());
  combined.set(node, { external, validation, errors });
  return errors;
};
