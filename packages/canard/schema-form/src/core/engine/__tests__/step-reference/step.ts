import { OutsideReferenceError } from './OutsideReferenceError';
import { copyState } from './copyState';
import { memberReports } from './memberReports';
import { settleInput } from './settleInput';
import type { TraceListener } from './traceTypes';
import type {
  Call,
  MemberReport,
  Operation,
  Result,
  Schema,
  State,
  Switches,
} from './types';

/**
 * Interpret one operation using only the authored schema and the explicit commit state.
 * @param schema - Form declarations in the step model subset.
 * @param previous - Prior commit whose context is retained by a reload with no explicit context.
 * @param operation - Caller write, ordered batch, array edit, reset, context change, or load.
 * @param switches - Interpretation options for this operation.
 * @param seed - Permutes only compatible Solve work and rule collection.
 * @param trace - Optional observation of the settled effects and reaction layers.
 * @param report - Optional observer of each member's diagnostics in delivery order.
 * @returns Committed view and state, the handler log, and any budget error.
 */
export function step(
  schema: Schema,
  previous: State | undefined,
  operation: Operation,
  switches: Switches = {},
  seed = 0,
  trace?: TraceListener,
  report?: (reports: readonly MemberReport[]) => void,
): Result {
  if (!('kind' in operation) || operation.kind !== 'batch') {
    const result = settleInput(
      schema,
      previous,
      operation,
      switches,
      seed,
      trace,
    );
    report?.(memberReports(result));
    return result;
  }
  const calls: Call[] = [];
  const errors: NonNullable<Result['error']>[] = [];
  const failures: NonNullable<Result['failures']> = [];
  const warnings: NonNullable<Result['warnings']> = [];
  const interactionResets: number[] = [];
  let result = previous
    ? {
        state: copyState(previous),
        readings: previous.failedReadings ?? previous.committed,
        calls,
      }
    : undefined;
  for (const write of operation.writes) {
    const next = settleInput(
      schema,
      result?.state,
      write,
      switches,
      seed,
      trace,
    );
    result = next;
    calls.push(...next.calls);
    report?.(memberReports(next));
    if (next.error) errors.push(next.error);
    if (next.failures) failures.push(...next.failures);
    if (next.warnings) warnings.push(...next.warnings);
    if (next.interactionResets)
      interactionResets.push(...next.interactionResets);
  }
  if (!result) throw new OutsideReferenceError('batch: no form state');
  return {
    ...result,
    calls,
    ...(errors.length ? { error: errors.at(-1), errors } : {}),
    ...(failures.length ? { failures } : {}),
    ...(warnings.length ? { warnings } : {}),
    ...(interactionResets.length ? { interactionResets } : {}),
  };
}
