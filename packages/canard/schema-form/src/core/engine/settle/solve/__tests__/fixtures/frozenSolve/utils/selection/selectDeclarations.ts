// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BoundDeclaration } from '../../../../../types/boundDeclaration';
import type { ProjectionState } from '../../../../../types/projectionState';
import { bindDeclarationGates } from './bindDeclarationGates';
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
  declarations: readonly BoundDeclaration[],
  path: string,
): BoundDeclaration[] =>
  declarations
    .filter((declaration) => {
      if (declaration.isValidationOnly) return false;
      if (declaration.gates.length === 0) return true;
      const checked = new Map();
      return bindDeclarationGates(state, declaration, path).every((gate) =>
        isGateSelected(state, gate, checked),
      );
    })
    .sort(compareDeclarations);
