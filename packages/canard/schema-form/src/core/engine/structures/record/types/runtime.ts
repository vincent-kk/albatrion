import type { Dictionary, Fn } from '@aileron/declare';

import type {
  FormErrorReporter,
  FormWarningCode,
  PendingFormErrorRecord,
} from '../../../../../errors';
import type { Blueprint, BlueprintSchemaType } from '../../blueprint';
import type { ValidationMode } from '../../../foundations/types/state';
import type { FieldNodeWriteKind } from '../../../foundations/types/value';
import type { PathKeyedMap } from '../../../foundations/utils/pathIndex/PathKeyedMap';
import type { PathKeyedSet } from '../../../foundations/utils/pathIndex/PathKeyedSet';
import type {
  ValidationCadence,
} from '../../../foundations/types/validationCadence';
import type { FieldNodeFactory } from './behavior';
import type { Publication } from './publication';
import type { FieldNodeDelivery, FieldNodeRecord } from './record';

/** Tree-local reverse watch paths used by commit delivery marking. */
interface FieldNodeWatchDeliveryIndex {
  /** Live nodes with at least one resolved watch path. */
  readonly allNodes: ReadonlySet<unknown>;
  /** Nodes whose effective watch list reads the context slot. */
  readonly contextNodes: ReadonlySet<unknown>;
  /** Replace one live node's effective resolved watch paths. */
  update(node: unknown, paths: readonly string[]): void;
  /** Forget an occurrence that left the shape or lost its watch list. */
  remove(node: unknown): void;
  /** Add watchers of path ancestors and descendants to the candidate set. */
  collectAffected(path: string, candidates: Set<unknown>): void;
}

/** Settlement diagnostics describe the last completed operation, including its commit number and cause when it ends with a failure. */
interface FieldNodeDiagnostics {
  /** Current settlement health. */
  status: 'stable' | 'degraded';
  /** Reason for a degraded commit. */
  cause?: SettlementFailureCause;
  /** Budget whose limit stopped settlement. */
  exceededBudget?: SettlementBudget;
  /** Completed repetitions when the operation exhausted a repetition budget. */
  iterations?: number;
  /** Commit number of the last completed operation when it ended with a failure. */
  commit?: number;
}

/** Root-owned settlement data reached through a record's runtime. */
interface FieldNodeRootRuntimeState {
  /** Form-level load source, read at node paths. */
  loadSnapshot: unknown;
  /** Final root output of the last root load commit; an absent box means no load committed. */
  loadBaseline?: { readonly value: unknown };
}

/** One reportable event of a chain, kept in the order it happened. */
export type ChainOccurrence =
  | { kind: 'error'; error: unknown }
  | { kind: 'record'; record: PendingFormErrorRecord };

/** Structured warning emitted when a committed source value misses its effective type. */
export interface MisfitRecord {
  readonly level: 'warning';
  readonly code: typeof FormWarningCode.Misfit;
  readonly path: string;
  readonly expected: {
    readonly schemaType: BlueprintSchemaType;
    readonly isNullable: boolean;
    readonly effective: BlueprintSchemaType;
  };
  readonly received:
    | 'string'
    | 'number'
    | 'integer'
    | 'nonFinite'
    | 'boolean'
    | 'null'
    | 'object'
    | 'array'
    | 'other';
  readonly reason: 'unconvertible';
  readonly source: MisfitSource;
}

/** Mounted binding ticket used by publication to release a held screen emission. */
export interface FieldNodeInputLifetime {
  /** Whether the input can still send an emission. */
  active: boolean;
  /** Release screen knowledge when the binding leaves its committed selection. */
  releaseHeldEmission?: () => void;
}

/** Input emission held by the open delivery, in caller entry order. */
export interface FieldNodeInputEmission<Self> {
  /** Public record through which the input emitted. */
  node: Self;
  /** Applied source or copied relay payload. */
  value: unknown;
  /** Mounted input binding, when the emitter came from a renderer. */
  lifetime?: FieldNodeInputLifetime;
}

/** The open write chain: how entries nest, what the chain collected and how far listeners may still feed back. */
export interface ChainRuntime<Self> {
  /** Public entry depth consumed by the later dispatcher. */
  entryDepth?: number;
  /** Number of active nested batch callbacks. */
  batchDepth?: number;
  /** Number of active nested `visitSubtree` walks on this tree. */
  visitDepth?: number;
  /** Entry whose write opened the batch held open until the outermost walk ends. */
  visitBatchEntry?: Self;
  /** Root that owns an entry, which can change during a rebuilt reset. */
  chainRoot?: Self;
  /** Replacement root used to finish a rebuilt open entry. */
  adoptedRoot?: unknown;
  /** Emitted root reference observed before this entry. */
  chainInitialOutputValue?: unknown;
  /** Outermost chain or standalone verdict-wave operation, cleared after delivery. */
  chainOrigin?: 'load' | 'write' | 'validate';
  /** Failures retained in occurrence order until the chain finishes. */
  chainErrors?: unknown[];
  /** Error and warning occurrences in their actual chain order. */
  chainOccurrences?: ChainOccurrence[];
  /**
   * Stack of enclosing chains' failure collections, innermost first; `outer` links the next.
   * A nested entry pushes on enter and pops on exit, so each failure is recorded once at its chain head.
   */
  enclosingChain?: {
    readonly errors: unknown[];
    readonly occurrences: ChainOccurrence[];
    readonly outer?: ChainRuntime<Self>['enclosingChain'];
  };
  /** True only while this form invokes its error reporter. */
  isReportingErrors?: boolean;
  /** Subscriber currently producing a delivery callback. */
  currentListener?: Fn<[event: FieldNodeDelivery]>;
  /** Feedback waves already produced by the current outer entry. */
  feedbackBudget?: number;
  /** Feedback producers already stopped at this chain's wave budget. */
  feedbackBlockedListeners?: Set<Fn<[event: FieldNodeDelivery]>>;
  /** Whether this chain already recorded its feedback limit failure. */
  isFeedbackLimitReported?: boolean;
  /** Callbacks of the form's observers (`onChange`, `onStateChange`) that are nested now. */
  observerDepth?: number;
  /** Whether that nesting reached the limit in the open entry, which calls no observer any more. */
  isObserverLimitReached?: boolean;
  /** Whether interaction flags changed since the last outer delivery. */
  hasStateChanged?: boolean;
}

/** Events waiting for delivery, who receives them, and what the last delivery already showed. */
interface DeliveryRuntime<Self> {
  /** Pending events consumed by the later dispatcher. */
  deliveries?: Set<Self>;
  /** Non-settlement events coalesced independently from commit deliveries. */
  queuedNonSettleEvents?: Set<Self>;
  /** Whether a non-settlement wave is draining, preventing listener reentry. */
  isFlushingQueuedEvents?: boolean;
  /** First captured public readings and accumulated changes in an open batch. */
  pendingPublication?: Publication<Self>;
  /** Per-node subscribers, allocated only for a subscribed tree. */
  listeners?: Map<unknown, Set<Fn<[event: FieldNodeDelivery]>>>;
  /** Nodes with revision bits marked before the commit visitor reaches them. */
  revisionNodes?: Set<Self>;
  /** Once publicly read, this tree permanently retains delivery payloads. */
  isRevisionObserved?: boolean;
  /** Unobserved bit-only transitions retained only by the current commit. */
  revisionTransitions?: WeakMap<
    object,
    Map<number, Readonly<Record<number, number>>>
  >;
  /** Live reverse watch dependencies, allocated on the first watched node. */
  deliveryWatchIndex?: FieldNodeWatchDeliveryIndex;
  /** Paths captured at value/state mutations and consumed by commit watch lookup. */
  deliveryAffectedPaths?: Set<string>;
  /** Last diagnostics reference observed by delivery marking. */
  deliveredDiagnostics?: FieldNodeDiagnostics;
  /** Context reference last observed by delivery marking. */
  deliveredContext?: Readonly<Dictionary<unknown>>;
  /** Ordered input emissions, cleared when the outer delivery closes. */
  inputEmissions?: FieldNodeInputEmission<Self>[];
  /** Unapplied emissions retained by publication alone, indexed by the mounted binding or the headless record. */
  heldInputEmissions?: Map<
    FieldNodeInputLifetime | Self,
    FieldNodeInputEmission<Self>
  >;
}

/** When the form is validated, and which request, run and result are current. */
interface ValidationRuntime<Self> {
  /** Selected validation engine, narrowed by the validation layer. */
  validator?: unknown;
  /** Form validation trigger policy. */
  validationMode?: ValidationMode;
  /** Effective trigger lifetime, independent of root-load and value commits. */
  validationEpoch?: number;
  /** Request stamp at the latest activation; only a subsequent full request replaces its verdict. */
  validationActivationStamp?: number;
  /** Most recent validation request/result version. */
  validationStamp?: number;
  /** Request stamp at the current load start; also identifies the load generation. */
  validationLoadStamp?: number;
  /** Stamp of the latest queued write-triggered request. */
  validationRequestStamp?: number;
  /** Stamp owned by the active chain's pre-delivery pending record. */
  validationPendingEntryStamp?: number;
  /** A write-triggered verdict is still pending. */
  isValidationPending?: boolean;
  /** Reset scopes requiring validation even with an unchanged root output value. */
  validationTargets?: Set<Self>;
  /** Subtree scopes merged into the next cadence-selected validation run. */
  validationPendingTargets?: Set<Self>;
  /** Newest started cadence or root run still owing target routing; handed to its successor before supersession. */
  activeValidationRun?: { stamp: number; targets: ReadonlySet<Self> };
  /** Lazily owned domain-free automatic timing lifetime, cancelled on root disposal. */
  validationCadence?: ValidationCadence;
  /** Latest domain callback selected by the cadence without inspecting its contents. */
  runValidation?: Fn<[], boolean>;
  /** Load defers validation until the binding's slot. */
  shouldDeferLoadValidation?: boolean;
  /** True after this load discovers that whole-schema compilation failed. */
  isValidationUnavailable?: boolean;
  /** Whether this load has reported its one whole-schema compilation failure. */
  isValidationCompileReported?: boolean;
  /** Dispatcher-owned path for asynchronous execution and delivery failures. */
  reportValidationFailure?: Fn<[failure: unknown]>;
  /** Most recent result and its commit number. */
  validationResult?: {
    readonly commit: number;
    readonly issues: readonly unknown[];
  };
  /** True after a routing replaced the routed list, until the validation wave publishes it. */
  hasValidationListChanged?: boolean;
}

/** Earlier eligibility to show errors, kept until validation catches up with the change. */
interface RevealRuntime<Self> {
  /** Only occurrences that currently hold a reveal baseline. */
  revealBaselineNodes?: Set<FieldNodeRecord<Self>>;
  /** Committed Form policy and its unreleased prior committed values with their generations. */
  revealPolicy?: {
    value: unknown;
    entries: { readonly value: unknown; readonly generation: number }[];
  };
  /** Public outer write/walk identity used to coalesce node snapshots. */
  revealWriteSequence?: number;
  /** Monotone generation shared by every node and policy history append. */
  revealBaselineGeneration?: number;
  /** Monotone notification snapshot for every eligibility-history release. */
  revealReleaseVersion?: number;
  /** Internal display listeners notified, from a copy, after every release. */
  revealReleaseListeners?: Set<Fn>;
  /** A nonpending record owes a one-shot post-paint drop. */
  isRevealDropOwed?: boolean;
  /** Identity invalidates an obsolete drop without changing the timing slot contract. */
  revealDropTask?: object;
}

/** What the delivery compares with, kept from the first change after the last delivery on, and what it still has to give out. */
export interface PendingIssueChanges<Self> {
  /** Places that another node edits than before, by the address each has now. */
  reassignedPaths: ReadonlySet<string>;
  /** The issue that each moved one was at first, so that one that comes back is the same object again. */
  readonly origins: Map<unknown, { readonly dataPath: string }>;
  /** What nodes showed at the values they edit. */
  readonly own: Map<unknown, readonly unknown[]>;
  /** What nodes showed at places without a field. */
  readonly unbound: Map<Self, readonly { readonly dataPath: string }[]>;
  /** The list of the form. */
  readonly globalErrors: readonly { readonly dataPath: string }[] | undefined;
}

/** Validator and external issues by the node that shows them, with the form-level lists. */
export interface IssueRuntime<Self> {
  /** Root external issues followed by the ordered whole-schema validator issues. */
  globalErrors?: readonly { dataPath: string }[];
  /** Latest ordered validator issues, including ownerless and hidden issues. */
  routedValidationErrors?: readonly { dataPath: string }[];
  /**
   * The verdict in effect at each place of the data: that of the last validation that was asked for the place or one above it. A place
   * keeps it while no field, or another one, edits it, so what is shown after a change of the tree is given out from here.
   */
  effectiveValidationErrors?: readonly { dataPath: string }[];
  /** Places that validations were asked for since the errors were last cleared, each with everything below it. */
  validatedPaths?: ReadonlySet<string>;
  /** What became of the shown issues since the last delivery, while the form changed without a validation. */
  pendingIssueChanges?: PendingIssueChanges<Self>;
  /** Last displayed validator issues, separate from external errors. */
  validationErrors?: Map<unknown, readonly unknown[]>;
  /** Nodes whose displayed validator issues changed in the last result. */
  validationChangedNodes?: Set<Self>;
  /** Validator issues below undefined child positions, keyed by their live owning node. */
  unboundValidationErrors?: Map<Self, readonly { dataPath: string }[]>;
  /** Owners whose validator portion of the unbound list changed before its delivery wave. */
  unboundValidationChangedNodes?: Set<Self>;
  /** External issues keyed by live node. */
  nodeErrors?: Map<unknown, readonly { dataPath: string }[]>;
  /** Own-error lists last delivered by the Form prop, keyed by their original recipients. */
  formExternalErrorGroups?: Map<Self, readonly { dataPath: string }[]>;
  /** Non-root nodes whose external issues changed since the last root rebuild; rebuilt once at exit or before the next delivery wave. */
  pendingExternalErrorNodes?: Set<unknown>;
  /** Issue references each non-root node last contributed to the root list; adoption fills it from the handed-over lists. */
  externalContributions?: Map<unknown, readonly { dataPath: string }[]>;
  /** Form-prop issues below undefined child positions, keyed by their live owning node. */
  unboundExternalErrors?: Map<Self, readonly { dataPath: string }[]>;
  /** External errors awaiting the replacement tree's first committed shape. */
  adoptedExternalErrors?: Map<string, readonly { dataPath: string }[]>;
  /** Stable merged reads of validator and external issues. */
  combinedErrors?: Map<
    unknown,
    {
      readonly external?: readonly unknown[];
      readonly validation?: readonly unknown[];
      readonly errors: readonly unknown[];
    }
  >;
  /** Stable merged unbound lists for owners that have both kinds of issues. */
  combinedUnboundErrors?: Map<
    Self,
    {
      readonly external: readonly { dataPath: string }[];
      readonly validation: readonly { dataPath: string }[];
      readonly errors: readonly { dataPath: string }[];
    }
  >;
}

/** Warnings reported once per load, and the observer that receives them. */
export interface WarningRuntime {
  /** Host observer for structured failures and warnings. */
  errorReporter?: FormErrorReporter;
  /** Warning identities already reported for this tree. */
  warningKeys?: Set<string>;
  /** Warnings held until the public entry commits and finishes delivery. */
  pendingWarningRecords?: Map<string, PendingFormErrorRecord>;
  /** Schema locations supplied by a binding after reference-only reset rebuilding. */
  rebuiltReferenceSchemaPaths?: readonly string[];
}

/** What the binding configures: its callbacks, its context and the defaults of a write. */
interface SettingsRuntime {
  /** Form context shared by every occurrence and expression in this tree; the factory supplies an empty object when none is given. */
  context: Readonly<Dictionary<unknown>>;
  /** Host callback after a completed entry changes the emitted root value. */
  onChange?: Fn<[value: unknown]>;
  /** Host callback after an entry changes interaction flags. */
  onStateChange?: Fn;
  /** Latest binding settings, deferred until the outer engine chain finishes. */
  applyPendingSettings?: Fn;
}

/** Source values that miss their effective types. */
export interface MisfitRuntime {
  /** Current paths whose source values miss their effective types. */
  misfitPaths: PathKeyedSet;
  /** Newly lit misfit records in the last committed batch. */
  misfitRecords?: readonly MisfitRecord[];
  /** Subtree misfit path lists, each row stamped with the commit that built it. */
  misfitsMemo?: PathKeyedMap<{
    commit: number;
    paths: readonly string[];
  }>;
  /** Memo, its size and the misfit set's mutation count right after the last memo build. */
  misfitsMemoBuild?: {
    /** Memo instance the build filled. */
    readonly memo: NonNullable<MisfitRuntime['misfitsMemo']>;
    /** Row count the build left. */
    readonly size: number;
    /** `misfitPaths.mutationCount` the build read. */
    readonly mutationCount: number;
  };
}

/** Everything one tree shares between its records: each owner's part, with the tree's blueprint, state and node creator. */
export interface FieldNodeRuntime<Self>
  extends FieldNodeRootRuntimeState,
    ChainRuntime<Self>,
    DeliveryRuntime<Self>,
    ValidationRuntime<Self>,
    RevealRuntime<Self>,
    IssueRuntime<Self>,
    WarningRuntime,
    SettingsRuntime,
    MisfitRuntime {
  /** Opaque mounted semantic state; its settlement owner interprets the record. */
  settlementState?: object;
  /**
   * Reject a public write during an authored settlement callback.
   * @param path - Canonical path of the attempted entry
   * @returns True when the callback records and refuses this write
   */
  refuseSettlementCallbackWrite?: (path: string) => boolean;
  /**
   * Read the declarations that apply to a field as its place brings them, where several places share its template: its published
   * selection names those of the place the template was built for.
   * @param node - The record of the field.
   * @returns Their authored identities, or undefined where `__selectedDeclarationIds__` tells them.
   */
  readPlacedDeclarationIds?: (node: Self) => readonly number[] | undefined;
  /**
   * Read which conditions told from a field hold. A declaration that several ways bring has the conditions of all of them, so it
   * does not tell itself which way is open.
   * @param node - The record of the field.
   * @returns Their authored addresses.
   */
  readHeldConditions?: (node: Self) => readonly string[];
  /** Number of current-shape nodes with a truthy value for each state key. */
  globalStateCounts: Map<string, number>;
  /** Stable aggregate of keys whose count is positive. */
  globalState: Readonly<Dictionary<true>>;
  /** Last committed active declarations keyed by the occurrence path and kind. */
  committedDeclarationIds?: PathKeyedMap<readonly number[]>;
  /** Required real analysis shared by this tree and its settlement engine. */
  blueprint: Blueprint;
  /** Number of completed synchronous settlement calls. */
  commitNumber?: number;
  /** Published diagnostics of the last completed operation. */
  diagnostics: FieldNodeDiagnostics;
  /** Single node creator used throughout this tree. */
  nodeFactory: FieldNodeFactory<Self>;
}


/** First failure that degraded a settlement, independent of a later budget exhaustion. */
export type SettlementFailureCause =
  | 'budget'
  | 'expression'
  | 'injectTarget'
  | 'writeShape'
  | 'sharedConflict';

/**
 * The limit that ended an input: `wave` when rules still changed the form after the last wave an input may take,
 * `structure` when the form grew past the fields it may show or a recursion past its depth.
 */
export type SettlementBudget = 'wave' | 'structure';

/** Name of the write that produced a misfit: a write kind, an automatic fill, or a gate change that re-read the source. */
export type MisfitSource = `${FieldNodeWriteKind}` | 'fill' | 'gate';
