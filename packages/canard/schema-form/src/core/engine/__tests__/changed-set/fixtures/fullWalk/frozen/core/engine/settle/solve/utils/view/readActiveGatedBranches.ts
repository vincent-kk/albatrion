// Frozen for judge W from src/core/engine/settle/solve/utils/view/readActiveGatedBranches.ts at 544b08ba1.
import { appendSegment } from '../../../../../../helpers/jsonPointer/utils/appendSegment';
import { isDescendantPath } from '../../../../../../helpers/jsonPointer/utils/isDescendantPath';
import { joinPointerWithPrefixOf } from '../../../../../../helpers/jsonPointer/utils/joinPointerWithPrefixOf';
import { parsePointerSegments } from '../../../../../../helpers/jsonPointer/utils/parsePointerSegments';
import type { PointerSegment } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '@/schema-form/core/engine/blueprint';
import type { FieldReading } from '@/schema-form/core/engine/settle/types/solvedState';

/**
 * Find the deepest numbered oneOf branch along a parsed schema pointer.
 * @param segments - Decoded segments of a declaration's schema pointer.
 * @returns The oneOf keyword's position and its branch name, when present.
 */
function findInnermostBranch(segments: readonly PointerSegment[]) {
  for (let index = segments.length - 2; index >= 0; index--) {
    if (segments[index] !== 'oneOf') continue;
    const name = segments[index + 1];
    if (typeof name === 'string' && /^\d+$/.test(name)) return { index, name };
  }
  return undefined;
}

/**
 * Find the `oneOf` arrays of which more than one branch gated inside itself contributes to a field.
 * A branch counts only when one of the declaration's gates is authored inside that branch, so a discriminator tag
 * or an ungated branch never counts.
 * @param selected - Declarations the solution selected for one live field, in declaration order
 * @returns Each such `oneOf` with its selected branch positions, or undefined when none has two
 */
export const readActiveGatedBranches = (
  selected: readonly PropertyDeclaration[],
): FieldReading['activeGatedBranches'] => {
  let byArray: Map<string, number[]> | undefined;
  for (const declaration of selected) {
    const segments = parsePointerSegments(declaration.schemaPath);
    const crossing = findInnermostBranch(segments);
    if (!crossing) continue;
    const schemaPath = joinPointerWithPrefixOf(
      declaration.schemaPath,
      segments.slice(0, crossing.index + 1),
    );
    const position = Number(crossing.name);
    const branch = appendSegment(schemaPath, crossing.name);
    if (
      !declaration.gates.some((gate) =>
        isDescendantPath(gate.schemaPath, branch),
      )
    )
      continue;
    byArray ??= new Map();
    const positions = byArray.get(schemaPath) ?? [];
    if (!positions.includes(position)) positions.push(position);
    byArray.set(schemaPath, positions);
  }
  if (!byArray) return undefined;
  const groups = [...byArray]
    .filter(([, branches]) => branches.length > 1)
    .map(([schemaPath, branches]) => ({ schemaPath, branches }));
  return groups.length ? groups : undefined;
};
