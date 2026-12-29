import {
  appendSegment,
  isDescendantPath,
  joinPointerWithPrefixOf,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_KEYWORD_ONE_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { BlueprintGate, PropertyDeclaration } from '../../types/node';
import { countLevels } from './readGatedBranch/countLevels';

/**
 * Read the branch membership that contributes to the product's active-gated-branch warning.
 * @param declaration - Authored declaration and all its original condition locations
 * @returns The innermost oneOf branch if it contains a gate of this declaration. A condition further out does not count: in a
 *   recursive definition it stands at the address of the same branch and chose the level above.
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
    const asked = new Set<string>();
    // A condition of this branch is written between the branch and the declaration, so its levels and those up to its host add up.
    const isInside = (gate: BlueprintGate, levels: number): boolean => {
      const left = levels - gate.hostEdges.length;
      if (gate.kind === 'ways') {
        // Several ways can lead through one condition, which has been found outside when it is met again.
        const question = `${gate.condition.id} ${left}`;
        if (asked.has(question)) return false;
        asked.add(question);
        return gate.condition.lists.some((list) =>
          list.some((each) => isInside(each, left)),
        );
      }
      return (gate.answer?.authoredPaths ?? [gate.schemaPath]).some(
        (path) =>
          isDescendantPath(path, branch) &&
          countLevels(parsePointerSegments(path).slice(start)) <= left,
      );
    };
    const start = index + 2;
    return declaration.gates.some((gate) =>
      isInside(gate, countLevels(segments.slice(start))),
    )
      ? Object.freeze({ schemaPath, position: Number(name) })
      : undefined;
  }
  return undefined;
}
