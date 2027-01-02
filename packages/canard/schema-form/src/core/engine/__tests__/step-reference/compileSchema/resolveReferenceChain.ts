import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { circularFragment } from './circularFragment';
import type { ReferenceTarget, localReferences } from './localReferences';

/**
 * Follow a declaration's reference chain in its authored resources.
 * @param holder - Start of the chain with its original schema location
 * @param resolve - Resolver indexed by the authored document and resource scopes
 * @param visiting - Locations already expanded at this slot
 * @returns Referents from nearest to farthest
 * @throws When a reference leads back to a location that is being expanded
 */
export function resolveReferenceChain(
  holder: ReferenceTarget,
  resolve: ReturnType<typeof localReferences>,
  visiting: readonly string[] = [],
): ReferenceTarget[] {
  const references: ReferenceTarget[] = [];
  for (let source = holder; hasOwnProperty(source.schema, '$ref'); ) {
    if (typeof source.schema.$ref !== 'string')
      throw new OutsideReferenceError('$ref');
    const next = resolve(source.schema.$ref, source.schemaPath);
    if (
      next.schemaPath === holder.schemaPath ||
      visiting.includes(next.schemaPath) ||
      references.some((item) => item.schemaPath === next.schemaPath)
    )
      circularFragment(source.schemaPath);
    references.push(next);
    source = next;
  }
  return references;
}
