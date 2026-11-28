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
 * @returns A resolver taking a reference string and the holder's canonical pointer, with
 *   a reader for the lexical scope indexed at an exact pointer.
 */
export const createReferenceResolver = (schema: BlueprintSchema) => {
  const context: ReferenceContext = { schema, options: {} };
  try {
    getResourceIndex(context);
  } catch {
    // The absent index records that the document's resource identifiers are invalid.
  }
  const resourceIndex = context.resourceIndex;
  /**
   * Resolve a reference using the analysis rule, including its root-scope fallback.
   * @param reference - Authored reference string.
   * @param schemaPath - Canonical pointer of its holder.
   * @returns Canonical target, or null if resolution fails.
   */
  const resolve = (
    reference: string,
    schemaPath: string,
  ): Nullable<ReferenceTarget> => {
    if (!resourceIndex) return null;
    try {
      return resolveReference(context, reference, schemaPath);
    } catch {
      return null;
    }
  };
  /**
   * Read the resource established at or inherited by an indexed schema position.
   * @param schemaPath - Canonical pointer of the position.
   * @returns Resource pointer, or undefined when the position has no indexed scope.
   */
  const readScope = (schemaPath: string) =>
    resourceIndex?.scopes.get(schemaPath)?.schemaPath;
  return Object.assign(resolve, { readScope });
};
