import { vi } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import { OutsideReferenceError } from '../../../__tests__/step-reference/OutsideReferenceError';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Result,
  Schema,
  State,
  Switches,
} from '../../../__tests__/step-reference/types';
import type { BlueprintSchema } from '../../../blueprint';
import * as entry from '../../operation';
import type { SettlementOutcome } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';
import { compareSettlementReading } from './compareSettlementReading';
import { copyPlainData } from './copyPlainData';
import { referenceOperationOf } from './referenceOperationOf';

/** Reference replay attached to every settlement of the trees built while it is active. */
export interface StepReferenceFollower {
  /** Throw the first difference between the engine and the reference since the last call. */
  check(): void;
  /** Number of operations compared with the reference so far. */
  readonly compared: number;
  /** Keyword or operation the reference does not model; the replay stops at the first one. */
  readonly outside: string | undefined;
  /** Detach from the engine's operation entry. */
  restore(): void;
}

/**
 * Replay every operation the engine settles on the model's executable reference and compare the readings.
 * Each completed engine operation is translated back to the reference's syntax and stepped on the reference's
 * own history; `compareSettlementReading` then compares outputs, live fields, types, default marks, derived keys,
 * reports and kept sources. Differences are held until `check` so that a step that catches errors cannot hide them.
 * A form or operation outside the reference's subset ends the replay and is named by `outside`.
 * @param schema - Authored record schema of the one tree whose operations are followed
 * @param compare - Comparison of one settled operation with the reference's result; all published readings by default
 * @param switches - Reference settings the form needs, such as the condition provider for `if` schemas
 * @returns The follower; call `restore` when the tree's history ends
 */
export function followStepReference(
  schema: BlueprintSchema,
  compare: (
    state: SettlementState,
    actual: SettlementOutcome,
    reference: Result,
  ) => void = compareSettlementReading,
  switches: Switches = {},
): StepReferenceFollower {
  if (!isPlainObject<Schema>(schema))
    throw Error('Reference comparison requires an authored record');
  const authored = copyPlainData(schema);
  if (!isPlainObject<Schema>(authored))
    throw Error('Reference comparison requires an authored record');
  const run = entry.operation;
  const failures: unknown[] = [];
  let prior: State | undefined;
  let compared = 0;
  let outside: string | undefined;
  const spy = vi
    .spyOn(entry, 'operation')
    .mockImplementation((...args) => {
      const [state, input] = args;
      const operation = referenceOperationOf(input, state);
      const outcome = run(...args);
      if (
        outside !== undefined ||
        operation === undefined ||
        outcome.kind !== 'settled'
      )
        return outcome;
      try {
        const reference = step(authored, prior, operation, switches);
        prior = reference.state;
        compared++;
        compare(state, outcome, reference);
      } catch (error) {
        if (error instanceof OutsideReferenceError) outside = error.keyword;
        else failures.push(error);
      }
      return outcome;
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
    restore() {
      spy.mockRestore();
    },
  };
}
