import type { EquationFact } from '../../../types/equationFact';

/** Per-attempt result fields observed by the canonical layout and report ledger. */
export type LayoutFact = Omit<EquationFact, 'reportingDeclaration'>;

/** Canonical layout observations that extend the published result. */
export interface ObservedLayout {
  /** Last attempt per occurrence, in authored order. */
  readonly outcomes: readonly (readonly [number, LayoutFact])[];
  /** Remaining topology, registers, charges and tuple observations. */
  readonly [name: string]: unknown;
}

/** Physical work excluded from semantic equality. */
interface ScheduleWork {
  /** Components entering the evaluator. */
  restarted: number;
  /** Bound sources obtained from the prior checkpoint or its source journal. */
  sourceBindingsSubstituted: number;
  /** Complete layouts that use the previous ordered relation. */
  relationsSubstituted: number;
  /** Successful component substitutions detected at a reuse seam. */
  substituted: number;
  /** Components omitted by the sparse queue across the complete history. */
  omitted: number;
  /** Component entries since the preceding layout observation. */
  entries: number;
  /** Root entries and child visits during the current Solve. */
  projectedNodes: number;
  /** Peak node visits for an observed Solve in this history. */
  maxProjectedNodes: number;
  /** Whether a loop owns the current read of a held scalar. */
  isMeasuringLoop: boolean;
}

/** Per-arm trace from the test harness's synchronous observation points. */
interface ScheduleObservation {
  /** Select the frozen scheduler, production with all occurrences reached, or production with binding evidence. */
  mode: 'frozen' | 'oracle' | 'full' | 'retained';
  /** Whether the replay reverses independent authored occurrences. */
  reverse: boolean;
  /** Solve invocation count, including each successful intermediate checkpoint. */
  solves: number;
  /** Ordered trace of completed layouts, their registers and budget effects. */
  layouts: ObservedLayout[];
  /** Both authored component orderings for every layout. */
  components: unknown[];
  /** Complete and failed Solve results before later reactions can change their inputs. */
  solutions: unknown[];
  /** Current expansion allowances after each discovered layout. */
  expansions: unknown[];
  /** Ordered recursive admissions from each Solve. */
  demands: unknown[];
  /** Completed checkpoints and their admitted live sets. */
  checkpoints: unknown[];
  /** Ordered entries to equation evaluation with each member's inputs. */
  attempts: [string, EquationFact][];
  /** Actual compiled expression and validator guard invocations in evaluation order. */
  calls: unknown[];
  /** Member-level effects before delivery folds them across a batch. */
  memberEffects: unknown[];
  /** Number of physical loop sweeps entered by this arm. */
  loopRuns: number;
  /** Number of live scalar binding incidences seen in each completed layout. */
  bindingSizes: number[];
  /** Number of successful completed certificates in each retained layout. */
  certificateSizes: number[];
  /** Slots whose source reference survives after the installed instance retires. */
  retainedRetiredSlots: string[];
  /** Work observed for this arm. */
  work: ScheduleWork;
}

/** Test-owned trace populated separately for each isolated schedule invocation. */
export const scheduleObservation: ScheduleObservation = {
  mode: 'retained',
  reverse: false,
  solves: 0,
  layouts: [],
  components: [],
  solutions: [],
  expansions: [],
  demands: [],
  checkpoints: [],
  attempts: [],
  calls: [],
  memberEffects: [],
  loopRuns: 0,
  bindingSizes: [],
  certificateSizes: [],
  retainedRetiredSlots: [],
  work: {
    restarted: 0,
    sourceBindingsSubstituted: 0,
    relationsSubstituted: 0,
    substituted: 0,
    omitted: 0,
    entries: 0,
    projectedNodes: 0,
    maxProjectedNodes: 0,
    isMeasuringLoop: false,
  },
};
