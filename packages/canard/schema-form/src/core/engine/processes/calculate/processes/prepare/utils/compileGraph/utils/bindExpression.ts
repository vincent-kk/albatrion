import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { ExpressionSite } from '../../../../../structures/graph/types/compiledGraph';
import type { CompileUnit } from '../../../types/compileUnit';
import { resolveArgument } from './resolveArgument';

/**
 * Bind an expression as the formula of an occurrence: its arguments resolve once,
 * at compile time, to local occurrences; an evaluation passes their read values in call order. A throw is left to the
 * evaluator, which knows the instance. The read list and the prerequisites join the unit's `holders`, so an external's
 * placeholder in either is rewritten once the unit's count is final.
 * @param unit - The unit; sets `formula` and `reads` of `occurrence` in its graph.
 * @param occurrence - The occurrence whose value the expression decides (a field or a flag).
 * @param site - The rule's field, subject and expression.
 * @param kind - Authored rule kind associated with the expression.
 * @param contextSlot - The occurrence of the whole form context in the form's unit.
 * @param prerequisites - Coordinates the rule observes without passing them to the expression: decisions that must pass
 *   before the rule is attached, or watched paths.
 * @returns Undefined when bound; else the first argument's refusal name from `resolveArgument`.
 */
export function bindExpression(
  unit: CompileUnit,
  occurrence: number,
  site: ExpressionSite,
  kind: string,
  contextSlot: number,
  prerequisites: number[] = [],
): string | undefined {
  const { graph } = unit;
  const resolved = site.expression.reads.map((read) =>
    resolveArgument(unit, read, site.field, contextSlot),
  );
  const reads = resolved.filter((at): at is number => typeof at === 'number');
  const refusal = resolved.find((at) => typeof at === 'string');
  if (refusal !== undefined) return refusal;
  const { expression } = site;
  const consumed = [...new Set([...reads, ...prerequisites])];
  const isFormula = kind === CONTROL_KEY.derived;
  if (isFormula) graph.formulaSites[occurrence] = expression;
  // The facts of a formula start with its expression (`Graph.formulaSites`).
  const first = isFormula ? 1 : 0;
  const places = reads.map((read) => first + consumed.indexOf(read));
  graph.formula[occurrence] = (facts) => {
    const values = new Array<unknown>(places.length);
    for (let index = 0; index < places.length; index++)
      values[index] = facts[places[index]];
    return expression.evaluate(values);
  };
  graph.reads[occurrence] = consumed;
  unit.holders.push(consumed, prerequisites);
  unit.sites.set(occurrence, site);
  const declaration = { schemaPath: expression.schemaPath, kind };
  (graph.equationDeclarations ??= new Map()).set(occurrence, () => declaration);
  return undefined;
}
