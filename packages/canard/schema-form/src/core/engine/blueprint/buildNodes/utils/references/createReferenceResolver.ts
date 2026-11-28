import type { Nullable } from '@aileron/declare';

import type { ReferenceContext } from '../../../types/analysis';
import type { SchemaResourceIndex } from '../../../types/references';
import type { BlueprintSchema } from '../../../types/schema';
import { type ReferenceTarget, resolveReference } from './resolveReference';
import { findAmbiguousIdentifier } from './resources/findAmbiguousIdentifier';
import { findUnregisteredIdentifier } from './resources/findUnregisteredIdentifier';
import { getResourceIndex } from './resources/getResourceIndex';

/**
 * Create the routing reader of the analysis's local reference targets and resource registrations.
 * @param schema - Authored root document; it is read without mutation.
 * @param index - Resource index already built by analysis, when it needed one.
 * @returns The resolver and whether unregistered or ambiguous identifiers prevent issue filtering.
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
  return Object.assign(resolve, {
    hasResourceIndex: resourceIndex !== undefined,
    hasAmbiguousIdentifier:
      resourceIndex !== undefined &&
      findAmbiguousIdentifier(resourceIndex) !== undefined,
    hasUnregisteredIdentifier:
      resourceIndex !== undefined &&
      findUnregisteredIdentifier(resourceIndex) !== undefined,
  });
};
