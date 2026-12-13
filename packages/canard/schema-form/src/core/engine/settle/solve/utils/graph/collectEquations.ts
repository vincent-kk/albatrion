import type { Equation } from '../../types/equation';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { BoundFormula } from '../derived/collectDerived/BoundFormula';
import { collectDerived } from '../derived/collectDerived';
import { collectFlags } from '../flags/collectFlags';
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
    ({ occurrence, reportingDeclaration, hasUnlistedProjectionTargets, ...targets }) => {
      const equation: Equation = {
        kind: 'gate',
        rule: occurrence,
        ...targets,
        reportingDeclaration: reportingDeclaration ?? occurrence.declaration,
      };
      if (hasUnlistedProjectionTargets)
        Object.defineProperty(equation, 'hasUnlistedProjectionTargets', { value: true });
      return equation;
    },
  );
  for (const rule of collectDerived(state, root))
    equations.push({ kind: 'derived', rule, targets: new Set([rule.pointer]) });
  equations.push(...collectFlags(state, root));
  return equations.sort((left, right) =>
    compareDeclarations(
      left.rule instanceof BoundFormula ? left.rule.order : left.rule.declaration,
      right.rule instanceof BoundFormula ? right.rule.order : right.rule.declaration,
    ),
  );
};
