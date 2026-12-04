import { isLoadScope } from '../../../../../utils/loadProtection/isLoadScope';
import { readProtectedValue } from '../../../../../utils/loadProtection/readProtectedValue';
import type { Equation } from '../../../../types/equation';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { findProjectedField } from '../../../projection/findProjectedField';
import { readProjectedProtectionTypes } from '../../../projection/readProjectedProtectionTypes';
import { isGateSelected } from '../../../selection/isGateSelected';
import { readEquationInputs } from '../../readEquationInputs';
import { readLoopBindings } from './readLoopFacts/readLoopBindings';

/**
 * Enumerate a loop member's canonical reads and the layout bindings that can affect them.
 * @param state - Solve input and registers left by preceding components
 * @param member - Equation about to enter a canonical sweep
 * @param root - Canonical projection with its settled predecessors
 * @param layout - Bound candidates including currently masked occurrences
 * @param trimmed - Potentially trimming arrays in the bound layout
 * @returns Ordered facts compared only with the preceding discovered layout
 */
export function readLoopFacts(
  state: ProjectionState,
  member: Equation,
  root: ProjectedField,
  layout: ProjectedField,
  trimmed: readonly string[],
): readonly unknown[] {
  const { isBranchless } = state.input.blueprint.capabilities;
  const bindings = readLoopBindings(layout, member, trimmed, isBranchless);
  const projection =
    layout === root
      ? bindings
      : readLoopBindings(root, member, trimmed, isBranchless);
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
