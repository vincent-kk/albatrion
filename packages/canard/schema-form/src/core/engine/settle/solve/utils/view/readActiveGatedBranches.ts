import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';
import type { FieldReading } from '../../../types/solvedState';

/** The innermost `oneOf` branch a schema path runs through: the array location and the branch position. */
const ONE_OF_BRANCH = /^(.*\/oneOf)\/(\d+)(?=\/|$)/;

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
    const crossed = ONE_OF_BRANCH.exec(declaration.schemaPath);
    if (!crossed) continue;
    const branch = `${crossed[1]}/${crossed[2]}`;
    if (!declaration.gates.some((gate) => isDescendantPath(gate.schemaPath, branch)))
      continue;
    byArray ??= new Map();
    const positions = byArray.get(crossed[1]) ?? [];
    const position = Number(crossed[2]);
    if (!positions.includes(position)) positions.push(position);
    byArray.set(crossed[1], positions);
  }
  if (!byArray) return undefined;
  const groups = [...byArray]
    .filter(([, branches]) => branches.length > 1)
    .map(([schemaPath, branches]) => ({ schemaPath, branches }));
  return groups.length ? groups : undefined;
};
