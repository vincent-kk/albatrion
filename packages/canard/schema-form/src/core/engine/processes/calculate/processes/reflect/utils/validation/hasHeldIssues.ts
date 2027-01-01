import type { HeldVerdict } from '../../../../../../structures/record';

/**
 * Tell whether a form keeps any issue. Without one no node shows any, however the form changes.
 * @param verdict - What the form keeps.
 */
export function hasHeldIssues({ effectiveIssues, latestIssues }: HeldVerdict): boolean {
  return effectiveIssues.length > 0 || latestIssues.length > 0;
}
