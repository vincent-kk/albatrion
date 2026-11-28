import type { Nullable } from '@aileron/declare';

import type { ReferenceContext } from '../../../types/analysis';
import type { SchemaResourceIndex } from '../../../types/references';
import type { BlueprintSchema } from '../../../types/schema';
import { type ReferenceTarget, resolveReference } from './resolveReference';
import { getResourceIndex } from './resources/getResourceIndex';

/**
 * Create the routing reader of the analysis's local reference targets and resource registrations.
 * @param schema - Authored root document; it is read without mutation.
 * @param index - Resource index already built by analysis, when it needed one.
 * @returns The resolver and read-only access to resource registration and dialect information.
 */
export const createReferenceResolver = (
  schema: BlueprintSchema,
  index?: SchemaResourceIndex,
) => {
  const context: ReferenceContext = {
    schema,
    resourceIndex: index,
    options: {},
  };
  try {
    getResourceIndex(context);
  } catch {
    // An absent index records that the document's resource identifiers are invalid.
  }
  const resourceIndex = context.resourceIndex;
  /**
   * Resolve a reference using the same lexical scope as construction.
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
   * Read a dialect declaration recognized by the resource index at a specific position.
   * @param schemaPath - Canonical pointer of the position.
   * @returns The declared dialect, if present at this position.
   */
  const readDeclaredDialect = (schemaPath: string) =>
    resourceIndex?.dialects.get(schemaPath);
  /**
   * Check whether the resource index registered an identifier at a specific position.
   * @param schemaPath - Canonical pointer of the position.
   * @returns Whether the position itself establishes a resource.
   */
  const isRegisteredResource = (schemaPath: string) =>
    resourceIndex?.registrations.has(schemaPath) === true;
  return Object.assign(resolve, {
    hasResourceIndex: resourceIndex !== undefined,
    readDeclaredDialect,
    isRegisteredResource,
  });
};
