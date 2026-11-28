import { JSONPointer, appendSegment } from '@/schema-form/helpers/jsonPointer';

import type {
  BlueprintSchema,
  createReferenceResolver,
} from '../../../../blueprint';
import { readSchemaIdentifierKeyword } from '../../../../utils/schema/readSchemaIdentifierKeyword';

/** Data position with inherited dialect, or its exit frame for cycle detection. */
type DocumentEntry = [
  value: object,
  pointer: string,
  dialect: string | undefined,
  isExit?: true,
];

/**
 * Read the authored document by its own keys, including arrays and non-schema data.
 * @param root - Authored document.
 * @param scanned - Canonical positions already visited by the schema keyword walk.
 * @param resolve - Analysis resolver and its registration and dialect lookups.
 * @returns Roots opened by resolvable references missed by the walk, or null when
 *   dynamic references, unregistered identifiers or intermediate references open every object.
 */
export const readDocumentReferenceGuards = (
  root: BlueprintSchema,
  scanned: ReadonlyMap<string, boolean>,
  resolve: ReturnType<typeof createReferenceResolver>,
): ReadonlySet<string> | null => {
  const roots = new Set<string>();
  if (typeof root !== 'object') return roots;
  if (!resolve.hasResourceIndex) return null;
  const ancestors = new WeakSet<object>();
  const pending: DocumentEntry[] = [[root, JSONPointer.Fragment, undefined]];
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [value, pointer, inheritedDialect, isExit] = entry;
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
    const dialect = resolve.readDeclaredDialect(pointer) ?? inheritedDialect;
    const identifier: unknown = Reflect.get(
      value,
      readSchemaIdentifierKeyword(dialect),
    );
    if (
      pointer !== JSONPointer.Fragment &&
      typeof identifier === 'string' &&
      !resolve.isRegisteredResource(pointer)
    )
      return null;
    if (!scanned.has(pointer)) {
      const reference: unknown = Reflect.get(value, '$ref');
      if (typeof reference === 'string') {
        const target = resolve(reference, pointer);
        if (target?.hasIntermediateReference) return null;
        if (target) roots.add(target.schemaPath);
      }
    }
    ancestors.add(value);
    pending.push([value, pointer, dialect, true]);
    for (const [key, child] of Object.entries(value))
      if (child !== null && typeof child === 'object')
        pending.push([child, appendSegment(pointer, key), dialect]);
  }
  return roots;
};
