import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type {
  ContributionInput,
  EdgeInput,
  ExpressionInput,
  FlagsInput,
} from '../../../../../../structures/contract/types/graphInput';
import { FLAG } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { CompileUnit } from '../../../../types/compileUnit';
import type {
  FieldCondition,
  GateCoordinate,
  SelectionContribution,
} from '../../../../../../structures/graph/types/selection';
import { FAILURE_SUBJECT_FLAG } from '../../../../../../structures/contract/constants/outcome';
import { addOccurrence } from '../addOccurrence';
import { bindControl } from '../bindControl';
import { bindExpression } from '../bindExpression';
import { bindJoinedGate } from './bindJoinedGate';
import { isJoinedGate } from './isJoinedGate';
import { bindSelectionGate } from './bindSelectionGate';
import { makeGateCoordinate } from './makeGateCoordinate';
import { FLAG_NAMES } from '../readFlagExpression';

/**
 * Bind the contribution's conditions, formula and flags in its template.
 * @param unit - The compiling template.
 * @param field - Representative of the field owning the contribution.
 * @param edge - Candidate carrying the contribution.
 * @param input - The authored contribution.
 * @param context - The context coordinate.
 * @returns The bound contribution.
 */
export function bindSelectionContribution(
  unit: CompileUnit,
  field: number,
  edge: EdgeInput,
  input: ContributionInput,
  context: number,
): SelectionContribution {
  const { graph } = unit;
  const guards: GateCoordinate[] = [];
  const conditions: FieldCondition[] = [];
  for (const definition of input.gates) {
    if (isJoinedGate(definition) && definition.host.climbSteps === 0) {
      const occurrence = bindJoinedGate(unit, field, definition, context, true);
      if (occurrence !== undefined)
        guards.push(makeGateCoordinate(occurrence, definition));
      continue;
    }
    const gate = bindSelectionGate(unit, field, definition, context);
    if (!definition.decidesField) {
      guards.push(gate);
      continue;
    }
    const appliesWhen = definition.decidesField.appliesWhen.map((required) =>
      bindSelectionGate(unit, field, required, context),
    );
    conditions.push({ gate, appliesWhen });
  }
  const derived =
    input.derived &&
    bindControl(unit, field, input.derived.expression, context);
  const flags: number[] = [];
  for (const name of FLAG_NAMES) {
    const expression = input.flags?.[name];
    if (!isFlagExpression(expression)) continue;
    const flag = addOccurrence(
      graph,
      FLAG,
      graph.pointer[field],
      $.Root,
      -1,
      0,
    );
    graph.owner[flag] = field;
    (graph.flagNames ??= new Map()).set(flag, name);
    (graph.selectedRules ??= new Set()).add(flag);
    bindExpression(
      unit,
      flag,
      { field, subject: FAILURE_SUBJECT_FLAG, expression },
      name,
      context,
    );
    flags.push(flag);
  }
  return { edge, input, guards, conditions, derived, flags };
}

/** Restrict the control to a compiled flag expression. */
function isFlagExpression(
  flag: FlagsInput[keyof FlagsInput],
): flag is ExpressionInput {
  return flag !== undefined && typeof flag === 'object';
}
