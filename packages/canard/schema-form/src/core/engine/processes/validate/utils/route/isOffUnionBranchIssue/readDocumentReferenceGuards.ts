import {
  JSONPointer as $,
  appendSegment,
} from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_REFERENCE,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintSchema } from '../../../../../structures/blueprint';
import type { createReferenceResolver } from '../../../../compile';

/** Authored object position or its exit frame for cycle detection. */
type DocumentEntry = [value: object, pointer: string, isExit?: true];

/**
 * Read the authored document by its own keys, including arrays and non-schema data.
 * @param root - Authored document.
 * @param scanned - Canonical positions already visited by the schema keyword walk.
 * @param resolve - Analysis resolver with its document-wide identifier guard.
 * @returns Roots opened by resolvable references missed by the walk, or null when
 *   dynamic references, unregistered or ambiguous identifiers, or intermediate references open every object.
 */
export const readDocumentReferenceGuards = (
  root: BlueprintSchema,
  scanned: ReadonlyMap<string, boolean>,
  resolve: ReturnType<typeof createReferenceResolver>,
): ReadonlySet<string> | null => {
  const roots = new Set<string>();
  if (typeof root !== 'object') return roots;
  if (
    !resolve.hasResourceIndex ||
    resolve.hasAmbiguousIdentifier ||
    resolve.hasUnregisteredIdentifier
  )
    return null;
  const ancestors = new WeakSet<object>();
  const pending: DocumentEntry[] = [[root, $.Fragment]];
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [value, pointer, isExit] = entry;
    if (isExit) {
      ancestors.delete(value);
      continue;
    }
    if (ancestors.has(value)) continue;
    if (
      typeof Reflect.get(value, '$dynamicRef') === 'string' ||
      typeof Reflect.get(value, '$recursiveRef') === 'string'
    )
      return null;
    if (!scanned.has(pointer)) {
      const reference: unknown = Reflect.get(value, SCHEMA_KEYWORD_REFERENCE);
      if (typeof reference === 'string') {
        const target = resolve(reference, pointer);
        if (target?.hasIntermediateReference) return null;
        if (target) roots.add(target.schemaPath);
      }
    }
    ancestors.add(value);
    pending.push([value, pointer, true]);
    for (const [key, child] of Object.entries(value))
      if (child !== null && typeof child === 'object')
        pending.push([child, appendSegment(pointer, key)]);
  }
  return roots;
};
