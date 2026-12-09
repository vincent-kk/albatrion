import { step } from './step';
import type { Operation, Result, Schema, Value } from './types';

/**
 * Run a fresh load followed by the listed writes.
 * @param schema - Authored trace form.
 * @param value - Source data for the load.
 * @param operations - Trace operations in call order.
 * @returns The final operation's result.
 */
export function play(
  schema: Schema,
  value: Value,
  ...operations: Operation[]
): Result {
  let result = step(schema, undefined, { kind: 'load', value });
  for (const operation of operations)
    result = step(schema, result.state, operation);
  return result;
}
