import type { SettlementState } from '../../../../settle/types/settlementState';
import type { FieldReading } from '../../../../settle/types/solvedState';
import { readPointer } from '../journal/observeJournal';
import {
  type ObservedSolve,
  disarmEngineProbe,
  engineProbe,
} from '../probe/engineProbe';

/** What a reviewer scene sees of the engine while it runs. */
export interface SettlementWatch {
  /** State of the last settled operation. */
  readonly state: () => SettlementState;
  /** Every Solve made by an operation since the watch started. */
  readonly solves: ObservedSolve[];
  /** The committed reading at a pointer of the last settled operation. */
  readonly committed: (pointer: string) => FieldReading | undefined;
}

/**
 * Observe the settlement state and Solves while a reviewer scene runs, then disarm the probe.
 * @param run - Scene body; receives the watch
 * @returns What the scene body returns
 */
export async function watchSettlement<Result>(
  run: (watch: SettlementWatch) => Promise<Result> | Result,
): Promise<Result> {
  let last: SettlementState | undefined;
  const solves: ObservedSolve[] = [];
  engineProbe.onOperation = (state) => {
    last = state;
  };
  engineProbe.onSolve = (solve) => {
    solves.push(solve);
  };
  const state = () => {
    if (!last) throw new Error('No operation has settled');
    return last;
  };
  try {
    return await run({
      state,
      solves,
      committed: (pointer) =>
        [...state().baseline.fields.values()].find(
          (reading) => readPointer(reading) === pointer,
        ),
    });
  } finally {
    disarmEngineProbe();
  }
}
