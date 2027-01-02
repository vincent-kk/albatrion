import { same } from '../same';
import type { Derived, Field, Value } from '../types';

/** One group's most recent bound arguments and its returned tuple or exception. */
type TupleEvaluation = { inputs: Value[] } & (
  | { tuple: readonly Value[] }
  | { cause: unknown }
);

/** Tuple evaluations scoped to one Solve, keyed by group lifetime. */
export type TupleEvaluations = Map<number, TupleEvaluation>;

/**
 * Project one member from the shared evaluation at its group's current inputs.
 * @param evaluations - Working evaluations for the layouts visited by this Solve.
 * @param host - Group occurrence hosting the formula.
 * @param formula - Authored expression and the selected member's tuple position.
 * @param element - Projection and count of authored arguments before member watches.
 * @param inputs - Current inputs for this member's full staleness key.
 * @returns This member's element of the shared tuple.
 * @throws The formula's exception or a TypeError for an invalid tuple.
 */
export function evaluateTupleElement(
  evaluations: TupleEvaluations,
  host: Field,
  formula: Derived['expression'],
  element: NonNullable<Derived['element']>,
  inputs: Value[],
): Value {
  const args = inputs.slice(0, element.argumentCount);
  const occurrence = host.slot.instance;
  let evaluation = evaluations.get(occurrence);
  if (!evaluation || !same(evaluation.inputs, args)) {
    try {
      const tuple = formula.run(args);
      if (!Array.isArray(tuple) || tuple.length !== element.length)
        throw new TypeError(
          `A virtual group derived must return an array of ${element.length} entries`,
        );
      evaluation = { inputs: args, tuple };
    } catch (cause) {
      evaluation = { inputs: args, cause };
    }
    evaluations.set(occurrence, evaluation);
  }
  if ('cause' in evaluation) throw evaluation.cause;
  return evaluation.tuple[element.index];
}
