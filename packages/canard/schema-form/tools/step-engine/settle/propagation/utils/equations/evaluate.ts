import { recordRuleFailure } from './evaluate/recordRuleFailure';
import type { Graph } from '../../types/graph';
import type { Form } from '../../types/form';

/**
 * Evaluates the expression of an occurrence on its consumed facts once it is stale (MODEL 202-208, 228). A derived
 * field returns the value it holds afterwards: f(c) when f returns a value, else its held source. With automatic writes
 * off (341) it is held without evaluation; under the load filter (391) it is evaluated and holds its protected source
 * whatever f returns, so a throw is still reported (MODEL 208: it "advances its key when no evaluation threw"; the
 * product's evaluateDerived.ts:94-121). A throw is counted in `instrument`.
 * @param form - The mounted form; its stored source is read.
 * @param d - A derived field, flag or gate occurrence.
 * @param c - The facts `d` consumes, in read order (see `readConsumed`).
 * @param T - The compiled template owning the field.
 * @param l - The field coordinate in that template.
 * @returns The raw result, or THREW when the expression threw (MODEL 208).
 */
export function evaluate(form: Form, d: number, c: unknown[], T: Graph, l: number): unknown {
  const held = form.stored[form.slot[d]];
  if (form.manual) return held;
  const isProtected = form.loading && form.initialHeld[d];
  const reads = T.reads[l];
  const view = T.view;
  for (let i = 0; i < reads.length; i++) view[reads[i]] = c[i];
  try {
    const value = T.formula[l]!(view);
    return value === undefined || isProtected ? held : value;
  } catch (cause) {
    return recordRuleFailure(form, d, cause, false);
  }
}
