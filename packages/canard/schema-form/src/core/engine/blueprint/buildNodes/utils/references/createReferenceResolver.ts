import type { Nullable } from '@aileron/declare';

import type { ReferenceContext } from '../../../types/analysis';
import type { BlueprintSchema } from '../../../types/schema';
import { resolveReference } from './resolveReference';
import { getResourceIndex } from './resources/getResourceIndex';

/** A reference target: the authored object and its canonical document pointer. */
export interface ReferenceTarget {
  /** Target schema object as authored. */
  readonly schema: BlueprintSchema;
  /** Canonical `#`-rooted pointer of the target in the authored document, also inside an embedded resource. */
  readonly schemaPath: string;
}

/**
 * Create a resolver of local references in one authored document, with the resolution rule
 * analysis uses. The document's embedded resources are indexed first, so a reference written
 * inside an embedded `$id` resource resolves relative to that resource.
 * @param schema - Authored root document; it is read, never changed.
 * @returns A resolver taking a reference string and the canonical pointer of the object that
 *   holds it, returning its target, or null when the reference is outside the document, does
 *   not identify a schema, or the document's resource identifiers are invalid.
 */
export const createReferenceResolver = (
  schema: BlueprintSchema,
): ((reference: string, schemaPath: string) => Nullable<ReferenceTarget>) => {
  const context: ReferenceContext = { schema, options: {} };
  try {
    getResourceIndex(context);
  } catch {
    return () => null;
  }
  return (reference, schemaPath) => {
    try {
      return resolveReference(context, reference, schemaPath);
    } catch {
      return null;
    }
  };
};
