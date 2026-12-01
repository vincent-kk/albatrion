import { step } from '../../../../__tests__/step-reference/step';
import type {
  Result,
  Schema,
  Settlement,
} from '../../../../__tests__/step-reference/types';
import { blueprint } from '../../../../blueprint';
import { compareSettlementReading } from '../../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../../__tests__/fixtures/operationInput';
import { operation } from '../../operation';
import { createSettlementState } from '../../utils/state/createSettlementState';

/**
 * Settle and compare each prefix of an authored history with independent source stores.
 * @param schema - Form given to both interpreters
 * @param operations - Mount followed by addressed operations
 */
export function compareSelectedFieldHistory(
  schema: Schema,
  operations: readonly Settlement[],
): void {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference: Result | undefined;
  for (const input of operations) {
    reference = step(schema, reference?.state, input);
    compareSettlementReading(
      state,
      operation(state, operationInput(input)),
      reference,
    );
  }
}
