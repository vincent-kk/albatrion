import { step } from '../step';
import type { TraceListener } from '../traceTypes';
import type { Result, Schema, Settlement } from '../types';

/** Authored form and optional initiating write after mount. */
export interface CausalBudgetForm {
  /** Stable form name from the budget examination. */
  name: string;
  /** Same authored rules for the engine and the reference. */
  schema: Schema;
  /** Caller input supplies this shape without materialization charges. */
  data: unknown;
  /** Starts a settlement from the mounted readings, when present. */
  write?: Settlement;
  /** Stops a branching witness if a regression prevents its expected refusal. */
  maxLayers?: number;
}

/**
 * Count admitted charges, retaining the diagnostic and readings of the tested operation.
 * @param form - One authored witness and initiating input.
 * @param seed - Permutation of compatible evaluation and handler order.
 * @returns The result, admitted charges and number of completed injection layers.
 */
export function observeCausalBudget(form: CausalBudgetForm, seed = 0) {
  let charges = 0;
  let layers = 0;
  let materializationLayers = 0;
  const trace: TraceListener = (event) => {
    if (event.kind === 'materialize') {
      materializationLayers++;
      charges += event.paths.length;
    }
    if (event.kind === 'default') charges++;
    if (event.kind === 'inject') {
      layers++;
      charges += event.calls.length;
    }
    if (
      form.maxLayers !== undefined &&
      materializationLayers + layers >= form.maxLayers
    )
      throw new Error('Budget witness reached the layer guard: ' + form.name);
  };
  let result: Result = step(
    form.schema,
    undefined,
    { kind: 'load', value: form.data },
    {},
    seed,
    trace,
  );
  if (form.write) {
    charges = 0;
    layers = 0;
    materializationLayers = 0;
    result = step(form.schema, result.state, form.write, {}, seed, trace);
  }
  return { result, charges, layers, materializationLayers };
}
