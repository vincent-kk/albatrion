import type { BoundDeclaration } from '../../../types/boundDeclaration';
import type { Equation } from '../../../types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import { findProjectedField } from '../../projection/findProjectedField';

/**
 * Find the first target, in binding order, that is live and selects the flag's control.
 * @param equation - Bound flag with the fields it is declared for
 * @param root - Projection at the flag's canonical position
 * @returns That target's selected declaration carrying the control, or undefined when no field
 * reads the flag in this projection
 */
export function readSelectingDeclaration(
  equation: Extract<Equation, { kind: 'flag' }>,
  root: ProjectedField,
): BoundDeclaration | undefined {
  const { schemaPath } = equation.rule.declaration;
  for (const target of equation.targets) {
    const field = findProjectedField(root, target);
    if (!field?.isLive) continue;
    const declaration = field.facets.find((facet) =>
      facet.scope === 'node' && facet.schemaPath === schemaPath &&
      (facet.controlHost ?? field.pointer) === equation.rule.host);
    if (declaration) return declaration;
  }
  return undefined;
}
