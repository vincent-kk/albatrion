import { isLoadScope } from '../../../../utils/loadProtection/isLoadScope';
import { readProtectedValue } from '../../../../utils/loadProtection/readProtectedValue';
import type { Equation } from '../frozenSolve/types/equation';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { findProjectedField } from '../frozenSolve/utils/projection/findProjectedField';
import { readProjectedProtectionTypes } from '../frozenSolve/utils/projection/readProjectedProtectionTypes';
import { isGateSelected } from '../frozenSolve/utils/selection/isGateSelected';
import { readEquationInputs } from '../frozenSolve/utils/graph/readEquationInputs';
import { generalReadLoopBindings } from './generalReadLoopBindings';

/**
 * Enumerate a loop member's canonical reads and the layout bindings that can affect them.
 * @param state - Solve input and registers left by preceding components
 * @param member - Equation about to enter a canonical sweep
 * @param root - Canonical projection with its settled predecessors
 * @param layout - Bound candidates including currently masked occurrences
 * @param trimmed - Potentially trimming arrays in the bound layout
 * @returns Ordered facts compared only with the preceding discovered layout
 */
export function generalReadLoopFacts(
  state: ProjectionState,
  member: Equation,
  root: ProjectedField,
  layout: ProjectedField,
  trimmed: readonly string[],
): readonly unknown[] {
  const bindings = generalReadLoopBindings(layout, member, trimmed);
  const projection =
    layout === root ? bindings : generalReadLoopBindings(root, member, trimmed);
  const inputs = readEquationInputs(state, member, root);
  if (member.kind === 'gate') {
    const { rule } = member;
    return [
      rule.reads,
      rule.ifNames,
      [...member.targets],
      (rule.admission?.alternatives ?? [rule]).map(({ prerequisites }) =>
        prerequisites.map((gate) => [gate.key, isGateSelected(state, gate)]),
      ),
      bindings,
      projection,
      inputs,
    ];
  }
  const { rule } = member;
  const field = findProjectedField(root, rule.pointer);
  const path = rule.source.path;
  const load = isLoadScope(field?.openingLoad, path)
    ? field?.openingLoad
    : isLoadScope(state.input.load, path)
      ? state.input.load
      : undefined;
  return [
    rule.reads,
    rule.arguments,
    rule.reportPointer,
    rule.element,
    bindings,
    projection,
    inputs,
    field?.derivedChoice?.schemaPath,
    field?.defaultChoice?.rule.schemaPath,
    field?.defaultChoice?.rule.value,
    field?.terminalSource?.value,
    field?.isClosing,
    load !== undefined,
    readProtectedValue(load, path, readProjectedProtectionTypes(root)),
  ];
}
