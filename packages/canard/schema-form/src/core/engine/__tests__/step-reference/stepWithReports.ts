import { step } from './step';
import type { MemberReport, Operation, Schema, State, Switches } from './types';

/**
 * Observe the reference commit and its member reports at the delivery boundary.
 * @param schema - Authored form declarations.
 * @param state - Incoming interpreter state, absent on mount.
 * @param operation - One operation or a batch of writes.
 * @param switches - Reference options used by the current comparison.
 * @returns The same committed result and the ordered diagnostic stream.
 */
export function stepWithReports(
  schema: Schema,
  state: State | undefined,
  operation: Operation,
  switches?: Switches,
) {
  const reports: MemberReport[] = [];
  const result = step(
    schema,
    state,
    operation,
    switches,
    0,
    undefined,
    (member) => reports.push(...member),
  );
  return { result, reports };
}
