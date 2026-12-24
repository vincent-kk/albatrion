import type { CompileUnit } from '../../../types/compileUnit';
import type { ExpressionSite } from '../../../../../structures/graph/types/compiledGraph';
import { resolveArgument } from './resolveArgument';

/**
 * Bind an expression as the formula of an occurrence: its arguments resolve once,
 * at compile time, to local occurrences; an evaluation passes their read values in call order. A throw is left to the
 * evaluator, which knows the instance. Both read lists join the unit's `holders`, so an external's
 * placeholder is rewritten once the unit's count is final.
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
  const args = new Array<unknown>(reads.length);
  const { expression } = site;
  graph.formula[occurrence] = (view: unknown[]) => {
    for (let readIndex = 0; readIndex < reads.length; readIndex++) args[readIndex] = view[reads[readIndex]];
    return expression.evaluate(args);
  };
  graph.reads[occurrence] = [...new Set([...reads, ...prerequisites])];
  unit.holders.push(reads, graph.reads[occurrence], prerequisites);
  unit.sites.set(occurrence, site);
  const declaration = { schemaPath: expression.schemaPath, kind };
  (graph.equationDeclarations ??= new Map()).set(occurrence, () => declaration);
  return undefined;
}
