import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  ExpressionInput,
  ReadInput,
} from '../../../../../structures/contract/types/graphInput';
import { FACT_VALUES } from '../../../../../structures/graph/constants/formulaFacts';
import type { CompileUnit } from '../../../types/compileUnit';
import { bindControl } from './bindControl';
import { bindWatch } from './bindWatch';

/**
 * Bind the formula of a field whose declarations apply in one order. An evaluation gets a new array of the values of its
 * arguments, so the author's expression cannot change what the field remembers. A throw is left to the evaluator, which knows
 * the instance.
 * @param unit - The unit of the field; its graph gains the formula and what wakes it.
 * @param field - The field.
 * @param expression - The authored formula.
 * @param paths - The paths the field watches, when a declaration states a list.
 * @param contextSlot - The occurrence of the whole form context.
 */
export function bindFormula(
  unit: CompileUnit,
  field: number,
  expression: ExpressionInput,
  paths: readonly ReadInput[] | undefined,
  contextSlot: number,
): void {
  const { graph } = unit;
  const derived = bindControl(unit, field, expression, contextSlot);
  const watch = paths && bindWatch(unit, field, paths, contextSlot);
  const reads = [...new Set([...derived.reads, ...(watch?.reads ?? [])])];
  const end = FACT_VALUES + derived.reads.length;
  graph.formulaSites[field] = { derived, watch };
  graph.formula[field] = (facts) =>
    expression.evaluate(facts.slice(FACT_VALUES, end));
  graph.reads[field] = reads;
  unit.holders.push(reads);
  unit.sites.set(field, { field, subject: CONTROL_KEY.derived, expression });
  (graph.equationDeclarations ??= new Map()).set(
    field,
    () => derived.declaration,
  );
}
