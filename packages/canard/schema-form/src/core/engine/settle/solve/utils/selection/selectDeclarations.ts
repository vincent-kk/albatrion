import type { PropertyDeclaration } from '../../../../blueprint';
import type { ProjectionState } from '../../types/projectionState';
import { bindGate } from './bindGate';
import { compareDeclarations } from './compareDeclarations';
import { isGateSelected } from './isGateSelected';

/**
 * Filter eligible contributions in authored order using bound condition decisions.
 * @param state - Expressions and current decisions for this solution
 * @param declarations - Concrete edge or root contributions
 * @param path - Current occurrence's data pointer
 * @returns Eligible structure and overlays, including shape-only contributions
 */
export const selectDeclarations = (
  state: ProjectionState,
  declarations: readonly PropertyDeclaration[],
  path: string,
): PropertyDeclaration[] =>
  declarations
    .filter(
      (declaration) =>
        !declaration.isValidationOnly &&
        declaration.gates.every((gate) =>
          isGateSelected(state, bindGate(state, gate, declaration, path)),
        ),
    )
    .sort(compareDeclarations);
