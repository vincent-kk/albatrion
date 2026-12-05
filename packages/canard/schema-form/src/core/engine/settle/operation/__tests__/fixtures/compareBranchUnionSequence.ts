import { expect } from 'vitest';

import { step } from '../../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
  Value,
} from '../../../../__tests__/step-reference/types';
import { blueprint } from '../../../../blueprint';
import type { BlueprintSchema } from '../../../../blueprint';
import { compareSettlementReading } from '../../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../../__tests__/fixtures/operationInput';
import { operation } from '../../operation';
import { createSettlementState } from '../../utils/state/createSettlementState';

/**
 * Replay independently mounted engine and reference histories at each boundary.
 * @param schema - Shared authored form within the reference's supported subset.
 * @param inputs - Load and addressed writes, resets, or array verbs.
 * @param freshLoad - Independent load expected to publish the same final value.
 */
export function compareBranchUnionSequence(
  schema: Exclude<BlueprintSchema, boolean>,
  inputs: readonly Settlement[],
  freshLoad?: { readonly value: Value },
): void {
  const mounted = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let previous: State | undefined;
  let finalOutput: Value;
  for (const [index, input] of inputs.entries()) {
    try {
      const reference = step(schema, previous, input);
      const actual = operation(mounted, operationInput(input));
      compareSettlementReading(mounted, actual, reference);
      if (actual.kind === 'settled') finalOutput = actual.published.output;
      previous = reference.state;
    } catch (cause) {
      throw new Error(
        `Reading differs at operation ${index}\n${String(cause)}`,
      );
    }
  }
  if (freshLoad) {
    const twin = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const load = { kind: 'load', value: freshLoad.value } as const;
    const actual = operation(twin, operationInput(load));
    const reference = step(schema, undefined, load);
    compareSettlementReading(twin, actual, reference);
    if (actual.kind !== 'settled') throw Error('Expected a completed load');
    expect(finalOutput).toStrictEqual(actual.published.output);
  }
}
