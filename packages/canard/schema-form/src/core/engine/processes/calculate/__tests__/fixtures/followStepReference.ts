import { isPlainObject } from '@winglet/common-utils/filter';

import { OutsideReferenceError } from '../../../../__tests__/step-reference/OutsideReferenceError';
import { step } from '../../../../__tests__/step-reference/step';
import type { Result, Schema, State, Switches } from '../../../../__tests__/step-reference/types';
import { copyPlainData } from './copyPlainData';
import type { FormEngine } from '../../structures/contract/types/formEngine';
import type { SettledOutcome } from '../../structures/contract/types/operationOutcome';
import { compareSettlementOutputs } from './compareSettlementOutputs';
import { compareSettlementReading } from './compareSettlementReading';
import { observeEngineOperations } from './engineObservers';
import { referenceOperationOf } from './referenceOperationOf';

/** A contract comparison of one settled operation. */
export interface StepReferenceFollower {
  check(): void;
  readonly compared: number;
  readonly outside: string | undefined;
  restore(): void;
}

type ContractComparison = (engine: FormEngine, actual: SettledOutcome, reference: Result) => void;

/**
 * Follow every operation of the new engine's roots while active, as the product's follower follows the product's.
 * @param schema - Authored record schema of the followed tree.
 * @param compare - The product comparison the test chose: `compareSettlementReading` or `compareSettlementOutputs` have a
 * contract counterpart; any other comparison is recorded as a difference at the first compared operation.
 * @param switches - Reference settings the form needs.
 * @returns The follower; `restore` detaches it
 * @throws Error when the schema is not an authored record
 */
export function followStepReference(
  schema: unknown,
  compare: typeof compareSettlementReading | typeof compareSettlementOutputs = compareSettlementReading,
  switches: Switches = {},
): StepReferenceFollower {
  const authored = copyPlainData(schema);
  if (!isPlainObject<Schema>(authored)) throw Error('Reference comparison requires an authored record');
  const contractCompare: ContractComparison | undefined =
    compare === compareSettlementReading
      ? (engine, actual, reference) => compareSettlementReading(engine, actual, reference, authored)
      : compare === compareSettlementOutputs
        ? (engine, _actual, reference) => compareSettlementOutputs(engine, reference)
        : undefined;
  const failures: unknown[] = [];
  let prior: State | undefined;
  let compared = 0;
  let outside: string | undefined;
  const detach = observeEngineOperations((engine, input, services) => {
    if (outside !== undefined) return undefined;
    let operation: ReturnType<typeof referenceOperationOf>;
    try {
      operation = referenceOperationOf(input, services, engine);
    } catch (error) {
      failures.push(error);
      return undefined;
    }
    if (operation === undefined) return undefined;
    return (outcome) => {
      if (outside !== undefined || outcome.kind !== 'settled') return;
      try {
        const reference = step(authored, prior, operation, switches);
        prior = reference.state;
        compared++;
        if (!contractCompare) throw Error('No contract counterpart of the comparison ' + (typeof compare === 'function' ? compare.name : String(compare)));
        contractCompare(engine, outcome, reference);
      } catch (error) {
        if (error instanceof OutsideReferenceError) outside = error.keyword;
        else failures.push(error);
      }
    };
  });
  return {
    check() {
      const first = failures[0];
      failures.length = 0;
      if (first !== undefined) throw first;
    },
    get compared() {
      return compared;
    },
    get outside() {
      return outside;
    },
    restore: detach,
  };
}
