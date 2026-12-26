import { expect } from 'vitest';

import { step } from './step';
import type { Operation, Result, Schema } from './types';

/**
 * Save the final output of an authored journey and load it into a fresh form.
 * @param schema - Schema shared by the original form and the reload.
 * @param operations - Initial load followed by the authored user actions.
 * @returns The saved and independently reloaded outputs, with the fresh handler calls.
 */
export function playReload(schema: Schema, operations: Operation[]) {
  let current: Result | undefined;
  for (const operation of operations) {
    current = step(schema, current?.state, operation);
    expect(current.error).toBeUndefined();
  }
  const saved = current?.readings.get('')?.output;
  const fresh = step(schema, undefined, { kind: 'load', value: saved });
  expect(fresh.error).toBeUndefined();
  return {
    saved,
    reloaded: fresh.readings.get('')?.output,
    calls: fresh.calls.map(({ path, value }) => [path, value]),
  };
}
