import {
  appendSegment,
  isDescendantPath,
  joinPointerWithPrefixOf,
  parsePointerSegments,
} from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';
import type { FieldReading } from '../../../types/solvedState';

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
    const index = segments.findLastIndex((segment, index) => {
      const position = segments[index + 1];
      return (
        segment === 'oneOf' &&
        typeof position === 'string' &&
        /^\d+$/.test(position)
      );
    });
    const branchName = segments[index + 1];
    if (index < 0 || typeof branchName !== 'string') continue;
    const schemaPath = joinPointerWithPrefixOf(
      declaration.schemaPath,
      segments.slice(0, index + 1),
    );
    const position = Number(branchName);
    const branch = appendSegment(schemaPath, branchName);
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
