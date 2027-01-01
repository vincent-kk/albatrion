import type { ExpressionSite } from '../../../../../structures/graph/types/compiledGraph';
import type { CompileUnit } from '../../../types/compileUnit';
import { resolveArgument } from './resolveArgument';

/**
 * Bind an expression as the rule of a condition or a flag: its arguments resolve once,
 * at compile time, to local occurrences; an evaluation passes their read values in call order. A throw is left to the
 * evaluator, which knows the instance. The read list and the prerequisites join the unit's `holders`, so an external's
 * placeholder in either is rewritten once the unit's count is final.
 * @param unit - The unit; sets `formula` and `reads` of `occurrence` in its graph.
 * @param occurrence - The occurrence whose value the expression decides.
 * @param site - The rule's field, subject and expression.
 * @param kind - Authored rule kind associated with the expression.
 * @param contextSlot - The occurrence of the whole form context in the form's unit.
 * @param prerequisites - Decisions that must pass before the rule is attached. The rule observes them without passing them to
 *   the expression.
 */
export function bindExpression(
  unit: CompileUnit,
  occurrence: number,
  site: ExpressionSite,
  kind: string,
  contextSlot: number,
  prerequisites: number[] = [],
): void {
  const { graph } = unit;
  const reads = site.expression.reads.map((read) =>
    resolveArgument(unit, read, site.field, contextSlot),
  );
  const { expression } = site;
  const consumed = [...new Set([...reads, ...prerequisites])];
  const places = reads.map((read) => consumed.indexOf(read));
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
}
