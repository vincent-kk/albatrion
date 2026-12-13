import type { DerivedResult } from '../../../../settle/solve/types/derivedResult';

/** One answer of the register comparison `sameComputation`. */
export interface ComparisonRecord {
  readonly previous: DerivedResult | undefined;
  readonly result: DerivedResult;
  readonly answer: boolean;
}

/** One evaluation of a derived equation, with the register it left. */
export interface EvaluationRecord {
  /** Source slot of the formula's field. */
  readonly slot: string;
  /** Schema path of the formula. */
  readonly declaration: string;
  /** `applyEquation`'s `changed`. */
  readonly changed: boolean;
  /** The register at the slot after the evaluation. */
  readonly register: DerivedResult | undefined;
}

/** One call of the held loop replay. */
export interface ReplayRecord {
  /** Slots of the formulas and hosts of the gates in the replayed component. */
  readonly slots: readonly string[];
  /** Whether the held sweep was installed. */
  readonly isReplayed: boolean;
}

/** Records of the claims probe for the running scene; a record is kept only while its list exists. */
export const claimsProbe: {
  comparisons?: ComparisonRecord[];
  evaluations?: EvaluationRecord[];
  replays?: ReplayRecord[];
  /** Answers of the reader seeding test, one per call: `nothing held` or `seeds <n>`. */
  seeds?: string[];
} = {};

/**
 * Start recording into fresh lists.
 * @returns The lists the probe fills
 */
export function armClaimsProbe(): Required<typeof claimsProbe> {
  const lists = { comparisons: [], evaluations: [], replays: [], seeds: [] };
  Object.assign(claimsProbe, lists);
  return lists;
}

/** Stop recording, so that one test's records never reach another's. */
export function disarmClaimsProbe(): void {
  claimsProbe.comparisons = undefined;
  claimsProbe.evaluations = undefined;
  claimsProbe.replays = undefined;
  claimsProbe.seeds = undefined;
}
