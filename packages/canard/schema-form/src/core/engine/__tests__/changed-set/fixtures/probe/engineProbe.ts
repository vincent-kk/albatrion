import type { SettlementInput } from '../../../../settle/types/operation';
import type { SettlementState } from '../../../../settle/types/settlementState';
import type { SolveInput, SolveResult } from '../../../../settle/types/solve';
import type { ProjectedField } from '../../../../settle/solve/types/projectedField';

/** One completed or failed Solve as the probe saw it. */
export interface ObservedSolve {
  /** Input passed by the operation, including the reuse predecessor. */
  readonly input: SolveInput;
  /** Result returned by the unmodified Solve. */
  readonly result: SolveResult;
  /** Pointers of every projected field created at a computing site in this Solve. */
  readonly computed: ReadonlySet<string>;
  /** Flag hosts in the order the solution evaluated them, memo hits excluded. */
  readonly flagHosts: readonly string[];
  /** Targets of every register the layouts of this Solve judged changed after an evaluation. */
  readonly registerTargets: ReadonlySet<string>;
}

/** One `get` of a Solve's path lookup (`createInstancesByPath`), as the probe saw it. */
export interface ObservedPathRead {
  /** Pointer asked. */
  readonly pointer: string;
  /** Reader that asked: `flagEvaluations`, `exhaustedMembers`, or `unlabeled` for any other. */
  readonly reader: string;
  /** Answer of the read. */
  readonly instance: number | undefined;
  /** Occurrences the read descended through (calls of `selectProjectedChildren` inside it). */
  readonly steps: number;
  /** Child route maps `selectProjectedChildren` built inside the read; an empty list is not seen. */
  readonly routeBuilds: number;
  /** Entries of those route maps. */
  readonly routeEntries: number;
}

/** Counts of the path read now running; set only while `onPathRead` listens. */
export interface PathReadCounts {
  steps: number;
  routeBuilds: number;
  routeEntries: number;
  /** Calls of `readFormattedPointerSegment` inside the running `selectProjectedChildren` call. */
  segments?: number;
}

/** One flag (host, schema path) the view's evaluator computed, memo hits excluded. */
export interface ObservedFlag {
  /** Projection root the evaluator reads the output from. */
  readonly root: ProjectedField;
  /** Control host the expression is resolved against. */
  readonly host: string;
  /** Authored schema path of the expression. */
  readonly schemaPath: string;
  /** The expression's authored dependencies, unresolved. */
  readonly dependencies: readonly string[];
}

/** Listeners and the Solve-local record shared by the engine mocks of one test worker. */
export const engineProbe: {
  /** Projected fields created at a computing site since the current Solve started. */
  computed?: Set<{ readonly pointer: string }>;
  /** Count a container reopened from its checkpoint row as computed (it reassembles its value). */
  isContainerRowComputed?: boolean;
  /** Flag hosts evaluated since the current Solve started. */
  flagHosts?: string[];
  /** Targets of registers judged changed since the current Solve started. */
  registerTargets?: Set<string>;
  /** Reader of the path lookup now running, set by the mocks that wrap a labelled reader. */
  pathReader?: string;
  /** Counts of the path read now running. */
  pathRead?: PathReadCounts;
  /** Called after every `get` of a Solve's path lookup. */
  onPathRead?: (read: ObservedPathRead) => void;
  /** The unwrapped Solve, for a fresh evaluation that no listener observes. */
  actualSolve?: (input: SolveInput) => SolveResult;
  /** Called before each flag evaluation the probe records in `flagHosts`. */
  onFlagEvaluate?: (flag: ObservedFlag) => void;
  /** Called after every Solve made by an operation. */
  onSolve?: (solve: ObservedSolve) => void;
  /** Called when a Solve starts, before any projection. */
  onSolveStart?: () => void;
  /** Called after every operation returns, with the state it settled. */
  onOperation?: (state: SettlementState, input: SettlementInput) => void;
  /** Called when an operation starts. */
  onOperationStart?: (input: SettlementInput) => void;
  /** Called with the changed record paths handed to the delivery queue, and the set itself. */
  onDelivery?: (
    changedPaths: readonly string[],
    changedNodes: ReadonlySet<object>,
  ) => void;
} = {};

/** Remove every listener so that one test's observations never reach another's. */
export function disarmEngineProbe(): void {
  engineProbe.onSolve = undefined;
  engineProbe.onSolveStart = undefined;
  engineProbe.onOperation = undefined;
  engineProbe.onOperationStart = undefined;
  engineProbe.onDelivery = undefined;
  engineProbe.onFlagEvaluate = undefined;
  engineProbe.isContainerRowComputed = undefined;
  engineProbe.onPathRead = undefined;
}
