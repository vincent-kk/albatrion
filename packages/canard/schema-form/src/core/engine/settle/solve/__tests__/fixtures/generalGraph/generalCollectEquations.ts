import type { Equation } from '../frozenSolve/types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { collectDerived } from '../frozenSolve/utils/derived/collectDerived';
import { collectGates } from '../frozenSolve/utils/graph/collectGates';
import { generalCompareDeclarations } from './generalCompareDeclarations';

/**
 * Bind all authored equations to one discovered source layout.
 * @param state - Compiled expression index and undecided registers
 * @param root - Provisional tree including latent candidates
 * @returns Equations in declaration and occurrence order for loop sweeps
 */
export const generalCollectEquations = (
  state: ProjectionState,
  root: ProjectedField,
): Equation[] => {
  const equations: Equation[] = collectGates(state, root).map(
    ({ occurrence, reportingDeclaration, ...targets }) => ({
      kind: 'gate',
      rule: occurrence,
      ...targets,
      reportingDeclaration: reportingDeclaration ?? occurrence.declaration,
    }),
  );
  for (const { source: { slot, path }, ...rule } of collectDerived(state, root))
    equations.push({
      kind: 'derived',
      rule: { ...rule, source: { slot, path } },
      targets: new Set([rule.pointer]),
    });
  return equations.sort((left, right) =>
    generalCompareDeclarations(left.rule.declaration, right.rule.declaration),
  );
};
