import { listGates } from '../gates/listGates';
import {
  appendSegment,
  isDescendantPath,
  joinPointerWithPrefixOf,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ONE_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { PropertyDeclaration } from '../../types/node';

/**
 * Read the branch membership that contributes to the product's active-gated-branch warning.
 * @param declaration - Authored declaration and all its original condition locations
 * @returns The innermost oneOf branch if it contains a gate of this declaration
 */
export function readGatedBranch(
  declaration: PropertyDeclaration,
): { readonly schemaPath: string; readonly position: number } | undefined {
  if (declaration.gates.length === 0) return undefined;
  const segments = parsePointerSegments(declaration.schemaPath);
  for (let index = segments.length - 2; index >= 0; index--) {
    const name = segments[index + 1];
    if (segments[index] !== SCHEMA_KEYWORD_ONE_OF || typeof name !== 'string' || !/^\d+$/.test(name))
      continue;
    const schemaPath = joinPointerWithPrefixOf(declaration.schemaPath, segments.slice(0, index + 1));
    const branch = appendSegment(schemaPath, name);
    if (
      listGates(declaration.gates).some(({ answer, schemaPath }) =>
        (answer?.authoredPaths ?? [schemaPath]).some((path) =>
          isDescendantPath(path, branch),
        ),
      )
    )
      return Object.freeze({ schemaPath, position: Number(name) });
    return undefined;
  }
  return undefined;
}
