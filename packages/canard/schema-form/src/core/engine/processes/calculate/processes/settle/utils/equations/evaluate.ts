import { recordRuleFailure } from './evaluate/recordRuleFailure';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';

/**
 * Evaluates the expression of an occurrence on its consumed facts once it is stale (MODEL 202-208, 228). A derived
 * field returns the value it holds afterwards: f(c) when f returns a value, else its held source. With automatic writes
 * off (341) it is held without evaluation; under the load filter (391) it is evaluated and holds its protected source
 * whatever f returns, so a throw is still reported (MODEL 208: it "advances its key when no evaluation threw"; the
 * product's evaluateDerived.ts:94-121). A throw is counted in `instrument`.
 * @param state - The mounted state; its stored source is read.
 * @param id - A derived field, flag or gate occurrence.
 * @param consumed - The facts `id` consumes, in read order (see `readConsumed`).
 * @param graph - The compiled template owning the field.
 * @param local - The field coordinate in that template.
 * @returns The raw result, or THREW when the expression threw (MODEL 208).
 */
export function evaluate(state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const held = state.stored[state.slot[id]];
  if (state.manual) return held;
  const isProtected = state.loading && state.initialHeld[id];
  const reads = graph.reads[local];
  const view = graph.view;
  for (let readIndex = 0; readIndex < reads.length; readIndex++) view[reads[readIndex]] = consumed[readIndex];
  try {
    const value = graph.formula[local]!(view);
    return value === undefined || isProtected ? held : value;
  } catch (cause) {
    return recordRuleFailure(state, id, cause, false);
  }
}
