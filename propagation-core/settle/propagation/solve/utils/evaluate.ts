import { LEAF } from '../../constants/occurrenceKinds';
import { THREW } from '../../constants/threw';
import type { Form } from '../../types/form';

/**
 * Evaluates the expression of an occurrence on its consumed facts once it is stale (MODEL 202-208, 228). A derived
 * field returns the value it holds afterwards: f(c) when f returns a value, else its held source. With automatic writes
 * off (341) it is held without evaluation; under the load filter (391) it is evaluated and holds its protected source
 * whatever f returns, so a throw is still reported (MODEL 208: it "advances its key when no evaluation threw"; the
 * product's evaluateDerived.ts:94-121). A flag or gate returns its boolean. Writes nothing to the form; a throw is
 * counted in `instrument`.
 * @param form - The mounted form; its stored source is read.
 * @param d - A derived field, flag or gate occurrence.
 * @param c - The facts `d` consumes, in read order (see `readConsumed`).
 * @returns The raw result, or THREW when the expression threw (the field keeps its held value, MODEL 208).
 */
export function evaluate(form: Form, d: number, c: unknown[]): unknown {
  const T = form.tmpl[d];
  const l = form.local[d];
  const leaf = form.kind[d] === LEAF;
  const held = leaf ? form.stored[form.slot[d]] : undefined;
  if (leaf && form.manual) return held;
  const isProtected = leaf && form.loading && form.initialHeld[d];
  const reads = T.reads[l];
  const view = T.view;
  for (let i = 0; i < reads.length; i++) view[reads[i]] = c[i];
  try {
    const value = T.formula[l]!(view);
    if (!leaf) return !!value;
    return value === undefined || isProtected ? held : value;
  } catch {
    if (form.instrument) form.instrument.throws++;
    return THREW;
  }
}
