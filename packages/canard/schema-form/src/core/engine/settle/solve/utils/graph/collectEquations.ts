import type { Equation } from '../../types/equation';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { collectDerived } from '../derived/collectDerived';
import { compareDeclarations } from '../selection/compareDeclarations';
import { collectGates } from './collectGates';

/**
 * Bind all authored equations to one discovered source layout.
 * @param state - Compiled expression index and undecided registers
 * @param root - Provisional tree including latent candidates
 * @returns Equations in declaration and occurrence order for loop sweeps
 */
export const collectEquations = (
  state: ProjectionState,
  root: ProjectedField,
): Equation[] => {
  const equations: Equation[] = collectGates(state, root).map(
    ({ occurrence, targets, rawTargets, typeTargets, reportingDeclaration }) => ({
      kind: 'gate',
      rule: occurrence,
      targets,
      rawTargets,
      typeTargets,
      reportingDeclaration: reportingDeclaration ?? occurrence.declaration,
    }),
  );
  for (const rule of collectDerived(state, root))
    equations.push({ kind: 'derived', rule, targets: new Set([rule.pointer]) });
  return equations.sort((left, right) =>
    compareDeclarations(left.rule.declaration, right.rule.declaration),
  );
};
