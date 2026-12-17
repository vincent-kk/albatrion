import type { DeclarationFailure, Field } from '../../types';
import { failureAddress } from './failureAddress';

/**
 * Locate the authored occurrence and any separate target of a report.
 * @param fields - Candidate layout of the evaluation.
 * @param failure - Declaration report whose public path may name a refused target.
 * @param target - Lifetime for a separately evaluated gate target.
 * @returns Typed occurrence and target addresses.
 */
export function locateFailure(
  fields: readonly Field[],
  failure: DeclarationFailure,
  target: number | undefined,
) {
  const refusedTarget =
    failure.kind === 'injectTarget' || failure.kind === 'injectVirtual';
  return {
    occurrence: failureAddress(
      fields,
      failure.instance,
      failure.kind === 'injectTarget'
        ? failure.details.sourcePath
        : failure.path,
    ),
    target: failureAddress(
      fields,
      target,
      refusedTarget ? failure.path : undefined,
    ),
  };
}
