import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord, FieldNodeRuntime } from '../../../record';
import type { ValidationIssue } from '../../types/issue';

/**
 * Read the combined nested issues for a live or departed occurrence.
 * @param node - Occurrence whose nested value errors are requested.
 * @returns External issues followed by validator issues, with a stable reference.
 */
export const readFieldNodeNestedValueErrors = <
  Self extends FieldNodeRecord<Self>,
>(
  node: Self,
): readonly ValidationIssue[] => {
  if (node.isDetached)
    return node.__detachedReads__?.nestedValueErrors ?? EMPTY_ARRAY;
  const runtime = node.runtime;
  const external = runtime.nestedValueExternalErrors?.get(node);
  const validation = runtime.nestedValueValidationErrors?.get(node);
  if (!external?.length) return validation?.length ? validation : EMPTY_ARRAY;
  if (!validation?.length) return external;
  const cached = runtime.combinedNestedValueErrors?.get(node);
  if (cached?.external === external && cached.validation === validation)
    return cached.errors;
  const errors = [...external, ...validation];
  const combined: NonNullable<
    FieldNodeRuntime<Self>['combinedNestedValueErrors']
  > = (runtime.combinedNestedValueErrors ??= new Map());
  combined.set(node, { external, validation, errors });
  return errors;
};
