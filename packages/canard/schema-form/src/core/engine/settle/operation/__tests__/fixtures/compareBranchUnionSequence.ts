import { step } from '../../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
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
 */
export function compareBranchUnionSequence(
  schema: Exclude<BlueprintSchema, boolean>,
  inputs: readonly Settlement[],
): void {
  const mounted = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let previous: State | undefined;
  for (const [index, input] of inputs.entries()) {
    try {
      const reference = step(schema, previous, input);
      compareSettlementReading(
        mounted,
        operation(mounted, operationInput(input)),
        reference,
      );
      previous = reference.state;
    } catch (cause) {
      throw new Error(
        `Reading differs at operation ${index}\n${String(cause)}`,
      );
    }
  }
}
