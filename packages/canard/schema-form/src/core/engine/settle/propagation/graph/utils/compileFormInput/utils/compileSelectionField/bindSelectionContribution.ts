import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type {
  ContributionInput,
  EdgeInput,
  ExpressionInput,
  FlagsInput,
} from '../../../../../../types/engineContract/formInput';
import { FLAG } from '../../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type {
  BoundControl,
  SelectionContribution,
} from '../../../../../types/selection';
import { addOccurrence } from '../addOccurrence';
import { bindExpression } from '../bindExpression';
import { resolveRead } from '../resolveRead';
import { bindSelectionGate } from './bindSelectionGate';

const flagsByName = ['visible', 'readOnly', 'disabled'] as const;

/**
 * Bind the contribution's conditions, formula and flags in its template.
 * @param unit - The compiling template.
 * @param field - Representative of the field owning the contribution.
 * @param edge - Candidate carrying the contribution.
 * @param input - The authored contribution.
 * @param context - The form context coordinate.
 * @returns The bound contribution, or the first refusal.
 */
export function bindSelectionContribution(
  unit: CompileUnit,
  field: number,
  edge: EdgeInput,
  input: ContributionInput,
  context: number,
): SelectionContribution | string {
  const { graph } = unit;
  const gates = [];
  for (const definition of input.gates) {
    const gate = bindSelectionGate(unit, field, definition, context);
    if (typeof gate === 'string') return gate;
    gates.push(gate);
  }
  const derived =
    input.derived &&
    bindControl(unit, field, input.derived.expression, context);
  if (typeof derived === 'string') return derived;
  const flags: number[] = [];
  for (const name of flagsByName) {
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
    const refusal = bindExpression(
      unit,
      flag,
      { field, subject: 'flag', expression },
      name,
      context,
    );
    if (refusal) return refusal;
    flags.push(flag);
  }
  return { edge, input, gates, derived, flags };
}

/** Bind a formula's arguments without choosing a formula for the address. */
function bindControl(
  unit: CompileUnit,
  field: number,
  expression: ExpressionInput,
  context: number,
): BoundControl | string {
  const resolved = expression.reads.map((read) =>
    resolveRead(unit, read, field, context),
  );
  const refusal = resolved.find((read) => typeof read === 'string');
  if (refusal !== undefined) return refusal;
  const reads = resolved.filter(
    (read): read is number => typeof read === 'number',
  );
  unit.holders.push(reads);
  return {
    expression,
    reads,
    declaration: { schemaPath: expression.schemaPath, kind: 'derived' },
  };
}

/** Restrict the control to a compiled flag expression. */
function isFlagExpression(
  flag: FlagsInput[keyof FlagsInput],
): flag is ExpressionInput {
  return flag !== undefined && typeof flag === 'object';
}
