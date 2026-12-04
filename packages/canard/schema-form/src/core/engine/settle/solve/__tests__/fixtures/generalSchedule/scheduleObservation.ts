/** Per-arm trace from the test harness's synchronous observation points. */
interface ScheduleObservation {
  /** Select the frozen scheduler, production with all occurrences reached, or production with binding evidence. */
  mode: 'frozen' | 'full' | 'retained';
  /** Solve invocation count, including each successful intermediate checkpoint. */
  solves: number;
  /** Ordered trace of completed layouts, their registers and budget effects. */
  layouts: unknown[];
  /** Complete and failed Solve results before later reactions can change their inputs. */
  solutions: unknown[];
  /** Current expansion allowances after each discovered layout. */
  expansions: unknown[];
  /** Completed checkpoints and their admitted live sets. */
  checkpoints: unknown[];
  /** Ordered entries to equation evaluation with each member's inputs. */
  attempts: unknown[];
  /** Actual compiled expression invocations in their evaluation order. */
  calls: unknown[];
  /** Member-level effects before delivery folds them across a batch. */
  memberEffects: unknown[];
  /** Number of physical loop sweeps entered by this arm. */
  loopRuns: number;
  /** Number of live scalar binding incidences seen in each completed layout. */
  bindingSizes: number[];
}

/** Test-owned trace populated separately for each isolated schedule invocation. */
export const scheduleObservation: ScheduleObservation = {
  mode: 'retained',
  solves: 0,
  layouts: [],
  solutions: [],
  expansions: [],
  checkpoints: [],
  attempts: [],
  calls: [],
  memberEffects: [],
  loopRuns: 0,
  bindingSizes: [],
};
