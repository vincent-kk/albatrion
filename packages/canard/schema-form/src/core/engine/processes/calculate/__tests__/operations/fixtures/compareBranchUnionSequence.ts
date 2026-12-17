import { expect } from 'vitest';

import type { Schema, Settlement, Value } from '../../../../../__tests__/step-reference/types';
import { compareSelectedFieldHistory } from '../../fixtures/compareSelectedFieldHistory';

/** Replay the dispatched history and a fresh load using independent reference histories. */
export function compareBranchUnionSequence(
  schema: Schema,
  inputs: readonly Settlement[],
  freshLoad?: { readonly value: Value },
): void {
  const root = compareSelectedFieldHistory(schema, inputs);
  if (freshLoad) {
    const twin = compareSelectedFieldHistory(schema, [
      { kind: 'load', value: freshLoad.value },
    ]);
    expect(root.outputValue).toStrictEqual(twin.outputValue);
  }
}
