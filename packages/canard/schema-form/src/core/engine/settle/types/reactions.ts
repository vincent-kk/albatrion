import type { SchemaFormError } from '@/schema-form/errors';

import type { BlueprintNode } from '../../blueprint';
import type { InstanceId, RuleInstance } from './address';
import type { InputCopyState } from './inputCopyState';
import type { DeclarationEvaluation } from './settlementFailure';
import type {
  InjectAttachment,
  SolvedBaseline,
  SolvedView,
} from './solvedState';
import type { LoadProtection } from './sourceState';
import type { Write } from './write';

/** Charged handler paired with the authored root used to detach its return. */
export type InjectFiring = InjectAttachment & {
  /** Destination template graph, absent in views constructed without a schema. */
  readonly inputTemplate?: BlueprintNode;
  /** Starting solution and sources of the returned writes. */
  readonly inputState?: InputCopyState;
};

/** One finished layer's normalized returns, in merge order. */
export interface InjectReturns {
  /** Defined entries only. Values remain independent of all handler arguments. */
  readonly writes: readonly (Write & {
    readonly origin: { readonly kind: 'inject' };
  })[];
  /** Outcome of each handler, even where it returns no entries. */
  readonly evaluations: readonly DeclarationEvaluation[];
  /** First public write refused while each affected handler was executing. */
  readonly refusedWrites?: readonly {
    /** Charged invocation whose entire return is discarded. */
    readonly rule: RuleInstance;
    /** Refused outgoing write's canonical address. */
    readonly path: string;
  }[];
}

/**
 * Run one charged handler in the operation's public-write guard.
 * @typeParam Result - The handler's normalized return and diagnostics
 * @param invoke - Isolated invocation, executed exactly once
 * @returns Normal result and the first refused public write, when present
 */
export type RunReaction = <Result>(invoke: () => Result) => {
  /** Normal result before the layer discards forbidden writes. */
  readonly result: Result;
  /** First refused public write while the handler was active. */
  readonly refusedPath?: string;
};

/** The authored and resolved addresses of a single refused returned entry. */
export interface InjectionRefusal {
  /** Address as returned by the handler. */
  readonly address: string;
  /** Resolved address when syntactically valid, otherwise the returned address. */
  readonly path: string;
}

/**
 * Write application delegated to the operation's current raw-source step.
 * It returns a refusal that discards the firing's whole return, or the `INVALID_VIRTUAL_NODE_VALUES`
 * error of a refused virtual group write after installing the firing's other writes, or nothing
 * when every write was installed.
 */
export type ApplyFiringWrites = (
  writes: InjectReturns['writes'],
  rule: RuleInstance,
  laterRefusal?: InjectionRefusal,
) => InjectionRefusal | SchemaFormError | undefined;

/** Firing set determined before invocation, so the operation can charge the full layer. */
export interface InjectLayer {
  /** All budget keys for the layer, in deterministic order. */
  readonly firings: readonly RuleInstance[];
  /**
   * Invoke the charged layer once, isolating arguments per handler.
   * @param run - Optional mounted write guard around each invocation
   * @param apply - Optional staged source application; no sources change if one entry is refused
   * @returns Defined writes in merge order and per-occurrence evaluation outcomes.
   */
  readonly collectWrites: (
    run?: RunReaction,
    apply?: ApplyFiringWrites,
  ) => InjectReturns;
}

/**
 * Select one effective default, returning its mark and budget key through its origin.
 * @param view - Complete current solution, with default places and dependencies
 * @param baseline - Last successful commit of the mount
 * @param defaultMarks - Lifetimes whose eligibility has already been consumed in this operation
 * @param load - Current load scopes and protected places, if any
 * @param inputTemplate - Root template of the authored destination candidates
 * @param inputState - Starting solution and sources that the write addresses
 * @returns The next effective fill write, or undefined when no candidate is ready
 * @remarks An ineffective fill stays pending for dependency ordering, is excluded
 * from candidacy and leaves no mark. Add ancestor edges to Solve's prerequisites
 * and follow their closure only through pending places.
 */
export type SelectDefault = (
  view: SolvedView,
  baseline: SolvedBaseline,
  defaultMarks: ReadonlySet<InstanceId>,
  load?: LoadProtection,
  inputTemplate?: BlueprintNode,
  inputState?: InputCopyState,
) => (Write & { readonly origin: { readonly kind: 'default' } }) | undefined;

/**
 * Plan a layer whose handlers share one immutable observation.
 * @param seen - Layer's previous observation, scoped to the empty baseline on load
 * @param view - Complete current solution with every fit default already taken
 * @param inputTemplate - Root template used to copy returned values
 * @param inputState - Starting solution and sources shared by this layer
 * @returns A firing set to charge before invoking the layer
 * @remarks "Handler mutations cannot change form readings" attempts to mutate
 * argument values, schemas, context and callable expandos, then compares the
 * form, earlier readings and the next handler's inputs. "Handler public writes
 * are refused" invokes a public write during the layer and checks the warning,
 * unchanged sources and absence of a nested settlement. Isolate argument data
 * and expose callable leaves through per-invocation delegates.
 */
export type CollectInjects = (
  seen: SolvedBaseline,
  view: SolvedView,
  inputTemplate?: BlueprintNode,
  inputState?: InputCopyState,
) => InjectLayer;
