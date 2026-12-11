import type { ExpressionSite, FailureSink } from '../../../../types/compiledForm';
import type { Graph } from '../../../../types/graph';
import { resolveRead } from './resolveRead';

/**
 * Bind an expression as the formula of an occurrence (MODEL "A declaration that throws"): its arguments resolve once,
 * at compile time, to local occurrences; an evaluation passes their read values in call order. A throw records its
 * cause in the sink under the occurrence and is rethrown, so the computing part keeps its own rule for the value; a
 * normal return removes the occurrence's earlier cause.
 * @param g - The graph; sets `formula` and `reads` of `occurrence`.
 * @param occurrence - The occurrence whose value the expression decides (a field or a flag).
 * @param site - The rule's field, subject and expression.
 * @param contextSlot - The occurrence of the whole form context.
 * @param failures - The sink the formula records into.
 * @returns False when an argument resolves to no field (the expression cannot be bound in the compiled scope).
 */
export function bindExpression(g: Graph, occurrence: number, site: ExpressionSite, contextSlot: number, failures: FailureSink): boolean {
  const reads = site.expression.reads.map((read) => resolveRead(g, read, site.field, contextSlot));
  if (reads.includes(-1)) return false;
  const args = new Array<unknown>(reads.length);
  const { causes } = failures;
  const { expression } = site;
  g.formula[occurrence] = (view: unknown[]) => {
    for (let i = 0; i < reads.length; i++) args[i] = view[reads[i]];
    try {
      const value = expression.evaluate(args);
      causes.delete(occurrence);
      return value;
    } catch (cause) {
      causes.set(occurrence, cause);
      throw cause;
    }
  };
  g.reads[occurrence] = [...new Set(reads)];
  failures.sites.set(occurrence, site);
  return true;
}
