// Unit H2: the follower of the roots the router sends to the new engine. It mirrors the product fixture
// settle/__tests__/fixtures/followStepReference.ts at the contract's entry: each `FormEngine.operate` of a followed
// engine (harness/follow/engineObservers.mts) is translated (referenceOperationOfContract.mts), stepped on the reference's
// own history and compared with the contract counterpart of the product comparison the test chose.
import { isPlainObject } from '@winglet/common-utils/filter';

import { OutsideReferenceError } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference/OutsideReferenceError.ts';
import { step } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference/step.ts';
import type { Result, Schema, State, Switches } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/step-reference/types.ts';
import { compareSettlementOutputs } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/__tests__/fixtures/compareSettlementOutputs.ts';
import { compareSettlementReading } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/__tests__/fixtures/compareSettlementReading.ts';
import { copyPlainData } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/__tests__/fixtures/copyPlainData.ts';
import type { StepReferenceFollower } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/__tests__/fixtures/followStepReference.ts';
import type { FormEngine } from '../../settle/types/engineContract/formEngine.ts';
import type { SettledOutcome } from '../../settle/types/engineContract/operationOutcome.ts';
import { compareContractOutputs } from './compareContractOutputs.mts';
import { compareContractReading } from './compareContractReading.mts';
import { observeEngineOperations } from './engineObservers.mts';
import { referenceOperationOfContract } from './referenceOperationOfContract.mts';

/** A contract comparison of one settled operation. */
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
export function followContractEngine(schema: unknown, compare: unknown, switches: Switches): StepReferenceFollower {
  const authored = copyPlainData(schema);
  if (!isPlainObject<Schema>(authored)) throw Error('Reference comparison requires an authored record');
  const contractCompare: ContractComparison | undefined =
    compare === compareSettlementReading
      ? (engine, actual, reference) => compareContractReading(engine, actual, reference, authored)
      : compare === compareSettlementOutputs
        ? (engine, _actual, reference) => compareContractOutputs(engine, reference)
        : undefined;
  const failures: unknown[] = [];
  let prior: State | undefined;
  let compared = 0;
  let outside: string | undefined;
  const detach = observeEngineOperations((engine, input, services) => {
    if (outside !== undefined) return undefined;
    let operation: ReturnType<typeof referenceOperationOfContract>;
    try {
      operation = referenceOperationOfContract(input, services, engine);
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
