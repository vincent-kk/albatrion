import type { Publication } from './publication';
import type { Dictionary, Fn } from '@aileron/declare';

import type {
  FormErrorReporter,
  FormWarningCode,
  PendingFormErrorRecord,
} from '../../../../errors';
import type {
  Blueprint,
  BlueprintSchemaType,
  EffectiveSchema,
} from '../../blueprint';
import type { InactiveValueResolver } from '../../types/controls';
import type { ValidationMode } from '../../types/state';
import type { FieldNodeWriteKind, WriteOption } from '../../types/value';
import type { PathKeyedMap } from '../../utils/pathIndex/PathKeyedMap';
import type { PathKeyedSet } from '../../utils/pathIndex/PathKeyedSet';
import type { StorageTarget } from '../../utils/paths/resolveStorageTargets';
import type { ValidationCadence } from '../../validationScheduling';
import type { FieldNodeFactory } from './behavior';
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

/** Settlement health for the most recent or first degraded commit. */
interface FieldNodeDiagnostics {
  /** Current settlement health. */
  status: 'stable' | 'degraded';
  /** Reason for a degraded commit. */
  cause?: SettlementFailureCause;
  /** Budget whose limit stopped settlement. */
  exceededBudget?: SettlementBudget;
  /** Number of iterations at the exceeded limit. */
  iterations?: number;
  /** Commit at which degradation was first recorded. */
  commit?: number;
}

/** Root-owned settlement data reached through a record's runtime. */
interface FieldNodeRootRuntimeState {
  /** Form-level load source, read at node paths. */
  loadSnapshot: unknown;
  /** Final root output of the last root load commit; an absent box means no load committed. */
  loadBaseline?: { readonly value: unknown };
  /** Current paths whose source values miss their effective types. */
  misfitPaths: PathKeyedSet;
}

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
  readonly reason: 'unconvertible' | 'ambiguous';
  readonly candidates?: readonly string[];
  readonly source: MisfitSource;
}

/** One host write's input and replacement mode for child distribution. */
export interface Distribution {
  /** Interpreted input distributed from this host during the current write. */
  readonly input: unknown;
  /** Whether absent child names are replaced as well. */
  readonly isWhole: boolean;
  /** Whether this distribution was an automatic transition write. */
  readonly isAutomatic: boolean;
  /** Provenance of an automatic input whose named children survive fill withdrawal. */
  writeOrigin?: 'declarative' | 'revived';
  /** Sequence of the supplying automatic write, reused by every re-read. */
  writeOrder?: number;
  /** Restored array positions whose sources remain under candidate-specific latent keys. */
  readonly retainedItemNames?: readonly string[];
  /** Surviving-slot reconstruction whose stored candidates remain authoritative. */
  readonly shouldPreserveLatent?: boolean;
}

/** Reusable settlement work containers bound to one tree's node type. */
export interface SettlementScratch<Self> {
  /** Whether a synchronous settlement currently owns these containers. */
  isInUse: boolean;
  /** Occurrences that first appeared during this settlement. */
  enteredNodes: Set<Self>;
  /** Pending occurrences reused during a later host wheel. */
  revivedNodes: Set<Self>;
  /** Previously committed occurrences absent from the final shape. */
  exitedNodes: Set<Self>;
  /** Temporarily absent occurrences, addressed by path and blueprint kind. */
  pendingExits: Map<string, Self>;
  /** Lazily allocated host-to-child pending counts, cleared alongside pendingExits. */
  pendingExitPaths?: Map<string, Map<string, number>>;
  /** Array items removed by length rather than declaration gating. */
  perishedNodes: Set<Self>;
  /** Active declaration choices waiting for commit. */
  selectedDeclarationIds: Map<Self, readonly number[]>;
  /** Original caller and fill inputs retained for effective-list interpretation. */
  writtenInputs: Map<Self, unknown>;
  /** Host writes to distribute to declared descendants. */
  distributedInputs: Map<Self, Distribution>;
  /** Wrong-kind hosts considered for conditional caller clearing. */
  wrongKindHosts: Set<Self>;
  /** First array length observed in this settlement for snapshot alignment. */
  arrayCounts: Map<Self, number>;
  /** Paths changed before settlement, retained for later UpdatePath delivery. */
  pathChanges: { node: Self; previous: string; current: string }[];
  /** Nodes whose absent source received a transition fill. */
  filledNodes: Set<Self>;
  /** Paths scheduled for recalculation. */
  dirtyPaths: Set<string>;
  /** Dirty descendant paths and their direct child names by ancestor. */
  dirtyChildrenByParent: Map<string, Map<string, string>>;
  /** Declaration-owner paths scheduled by reverse dependencies or context reads. */
  dependencyOwnerPaths: Set<string>;
  /** Hosts scheduled for a new shape selection. */
  shapeDirtyPaths: Set<string>;
  /** Paths whose own source channels changed. */
  changedSource: Set<string>;
  /** Explicit caller changes retained for Source B. */
  explicitSource: Set<string>;
  /** Nodes whose source or calculated result changed. */
  changedNodes: Set<Self>;
  /** Nodes visited by calculation whose final state keys need publication. */
  stateDirtyNodes: Set<Self>;
  /** Effective schemas recorded before this settlement. */
  originalSchemas: Map<string, EffectiveSchema>;
}

/** Last relayed input output value retained until the first synchronous settlement. */
interface FieldNodeInputRelay<Self> {
  /** Input occurrence whose final value is checked before omitting Refresh. */
  node: Self;
  /** Occurrence path when the relay was recorded, which must still match at settlement. */
  path: string;
  /** Evaluated output value compared by the delivery-value identity rule. */
  value: unknown;
}

/** Minimal per-tree slots consumed by the first settlement engine. */
export interface FieldNodeRuntime<Self> extends FieldNodeRootRuntimeState {
  /** Opaque mounted semantic state; its settlement owner interprets the record. */
  settlementState?: object;
  /**
   * Reject a public write during an authored settlement callback.
   * @param path - Canonical path of the attempted entry
   * @returns True when the callback records and refuses this write
   */
  refuseSettlementCallbackWrite?: (path: string) => boolean;
  /** Hosts whose unpublished slot changes must become visible at a commit. */
  slotDirtyHosts?: Set<Self>;
  /** Last issued static whole-write generation; never reused within this tree. */
  writeEpoch?: number;
  /** Number of current-shape nodes with a truthy value for each state key. */
  globalStateCounts: Map<string, number>;
  /** Stable aggregate of keys whose count is positive. */
  globalState: Readonly<Dictionary<true>>;
  /** Pending events consumed by the later dispatcher. */
  deliveries?: Set<Self>;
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
  /** Public entry depth consumed by the later dispatcher. */
  entryDepth?: number;
  /** Feedback waves already produced by the current outer entry. */
  feedbackBudget?: number;
  /** Current nested onChange callback count. */
  onChangeBudget?: number;
  /** Root that owns an entry, which can change during a rebuilt reset. */
  chainRoot?: Self;
  /** Replacement root used to finish a rebuilt open entry. */
  adoptedRoot?: unknown;
  /** Emitted root reference observed before this entry. */
  chainInitialOutputValue?: unknown;
  /** Failures retained in occurrence order until the chain finishes. */
  chainErrors?: unknown[];
  /** Outermost chain or standalone verdict-wave operation, cleared after delivery. */
  chainOrigin?: 'load' | 'write' | 'validate';
  /** Error and warning occurrences in their actual chain order. */
  chainOccurrences?: (
    | { kind: 'error'; error: unknown }
    | { kind: 'record'; record: PendingFormErrorRecord }
  )[];
  /**
   * Stack of enclosing chains' failure collections, innermost first; `outer` links the next.
   * A nested entry pushes on enter and pops on exit, so each failure is recorded once at its chain head.
   */
  enclosingChain?: {
    readonly errors: unknown[];
    readonly occurrences: NonNullable<
      FieldNodeRuntime<Self>['chainOccurrences']
    >;
    readonly outer?: FieldNodeRuntime<Self>['enclosingChain'];
  };
  /** True only while this form invokes its error reporter. */
  isReportingErrors?: boolean;
  /** Schema locations supplied by a binding after reference-only reset rebuilding. */
  rebuiltReferenceSchemaPaths?: readonly string[];
  /** Per-node subscribers, allocated only for a subscribed tree. */
  listeners?: Map<unknown, Set<Fn<[event: FieldNodeDelivery]>>>;
  /** Instance-bound exit resolvers; allocated only for registered nodes. */
  inactiveListeners?: Map<unknown, Set<InactiveValueResolver<unknown>>>;
  /** True only while a synchronous exit resolver is executing. */
  isResolvingInactiveValue?: boolean;
  /** Subscriber currently producing a delivery callback. */
  currentListener?: Fn<[event: FieldNodeDelivery]>;
  /** Feedback producers already stopped at this chain's wave budget. */
  feedbackBlockedListeners?: Set<Fn<[event: FieldNodeDelivery]>>;
  /** Whether this chain already recorded its feedback limit failure. */
  isFeedbackLimitReported?: boolean;
  /** Number of active nested batch callbacks. */
  batchDepth?: number;
  /** Final output reconciliation is eligible only after a batched array verb. */
  batchHasArrayOperation?: true;
  /** Last relayed input output value per node, consumed by the first synchronous settlement. */
  inputRelays?: FieldNodeInputRelay<Self>[];
  /** First captured public readings and accumulated changes in an open batch. */
  pendingPublication?: Publication<Self>;
  /** Number of active nested `visitSubtree` walks on this tree. */
  visitDepth?: number;
  /** Entry whose write opened the batch held open until the outermost walk ends. */
  visitBatchEntry?: Self;
  /** Caller writes postponed until the outer batch callback finishes. */
  batchWrites?: {
    node: Self;
    value: unknown;
    option: WriteOption;
    source?: FieldNodeWriteKind.Input | FieldNodeWriteKind.Automatic;
    /** Physical fields admitted by a virtual call before later marks settle. */
    virtualTargets?: readonly StorageTarget<Self>[];
  }[];
  /** Load defers validation until the binding's slot. */
  shouldDeferLoadValidation?: boolean;
  /** External errors awaiting the replacement tree's first committed shape. */
  adoptedExternalErrors?: Map<string, readonly { dataPath: string }[]>;
  /** Reset scopes requiring validation even with an unchanged root output value. */
  validationTargets?: Set<Self>;
  /** Non-settlement events coalesced independently from commit deliveries. */
  queuedNonSettleEvents?: Set<Self>;
  /** Whether a non-settlement wave is draining, preventing listener reentry. */
  isFlushingQueuedEvents?: boolean;
  /** Whether interaction flags changed since the last outer delivery. */
  hasStateChanged?: boolean;
  /** Warning identities already reported for this tree. */
  warningKeys?: Set<string>;
  /** Warnings held until the public entry commits and finishes delivery. */
  pendingWarningRecords?: Map<string, PendingFormErrorRecord>;
  /** Data-path ancestor to warning keys, for change-proportional moves/pruning. */
  warningKeysByPath?: Map<string, Set<string>>;
  /** Guard failures awaiting the current public entry's final delivery. */
  guardFailureRecords?: Map<string, PendingFormErrorRecord>;
  /** Failed guards already reported by this consuming tree. */
  reportedGuardFailures?: Set<string>;
  /** Development mount pass: only `if` guard failures are deferred as records without throwing;
   * every other gate failure (expression and discriminator gates) is built as in production. */
  isInMountingGuardPass?: boolean;
  /** Host observer for structured failures and warnings. */
  errorReporter?: FormErrorReporter;
  /** Selected validation engine, narrowed by the validation layer. */
  validator?: unknown;
  /** Latest binding settings, deferred until the outer engine chain finishes. */
  applyPendingSettings?: Fn;
  /** Effective trigger lifetime, independent of root-load and value commits. */
  validationEpoch?: number;
  /** Request stamp at the latest activation; only a subsequent full request replaces its verdict. */
  validationActivationStamp?: number;
  /** Form validation trigger policy. */
  validationMode?: ValidationMode;
  /** Host callback after a completed entry changes the emitted root value. */
  onChange?: Fn<[value: unknown]>;
  /** Host callback after an entry changes interaction flags. */
  onStateChange?: Fn;
  /** Most recent validation request/result version. */
  validationStamp?: number;
  /** Request stamp at the current load start; also identifies the load generation. */
  validationLoadStamp?: number;
  /** Stamp of the latest queued write-triggered request. */
  validationRequestStamp?: number;
  /** Root external issues followed by the ordered whole-schema validator issues. */
  globalErrors?: readonly { dataPath: string }[];
  /** Latest ordered validator issues, including ownerless and hidden issues. */
  routedValidationErrors?: readonly { dataPath: string }[];
  /** Last displayed validator issues, separate from external errors. */
  validationErrors?: Map<unknown, readonly unknown[]>;
  /** Nodes whose displayed validator issues changed in the last result. */
  validationChangedNodes?: Set<Self>;
  /** Validator issues below undefined child positions, keyed by their live owning node. */
  unboundValidationErrors?: Map<Self, readonly { dataPath: string }[]>;
  /** Owners whose validator portion of the unbound list changed before its delivery wave. */
  unboundValidationChangedNodes?: Set<Self>;
  /** Form-prop issues below undefined child positions, keyed by their live owning node. */
  unboundExternalErrors?: Map<Self, readonly { dataPath: string }[]>;
  /** Stable merged unbound lists for owners that have both kinds of issues. */
  combinedUnboundErrors?: Map<
    Self,
    {
      readonly external: readonly { dataPath: string }[];
      readonly validation: readonly { dataPath: string }[];
      readonly errors: readonly { dataPath: string }[];
    }
  >;
  /** True after this load discovers that whole-schema compilation failed. */
  isValidationUnavailable?: boolean;
  /** Whether this load has reported its one whole-schema compilation failure. */
  isValidationCompileReported?: boolean;
  /** Dispatcher-owned path for asynchronous execution and delivery failures. */
  reportValidationFailure?: Fn<[failure: unknown]>;
  /** Lazily owned domain-free automatic timing lifetime, cancelled on root disposal. */
  validationCadence?: ValidationCadence;
  /** Latest domain callback selected by the cadence without inspecting its contents. */
  runValidation?: Fn<[], boolean>;
  /** A write-triggered verdict is still pending. */
  isValidationPending?: boolean;
  /** Only occurrences that currently hold a reveal baseline. */
  revealBaselineNodes?: Set<FieldNodeRecord<Self>>;
  /** Committed Form policy and its unreleased prior committed values with their generations. */
  revealPolicy?: {
    value: unknown;
    entries: { readonly value: unknown; readonly generation: number }[];
  };
  /** Public outer write/walk identity used to coalesce node snapshots. */
  revealWriteSequence?: number;
  /** Monotone notification snapshot for every eligibility-history release. */
  revealReleaseVersion?: number;
  /** Monotone generation shared by every node and policy history append. */
  revealBaselineGeneration?: number;
  /** A nonpending record owes a one-shot post-paint drop. */
  isRevealDropOwed?: boolean;
  /** Identity invalidates an obsolete drop without changing the timing slot contract. */
  revealDropTask?: object;
  /** Stamp owned by the active chain's pre-delivery pending record. */
  validationPendingEntryStamp?: number;
  /** Internal display listeners notified, from a copy, after every release. */
  revealReleaseListeners?: Set<Fn>;
  /** Subtree scopes merged into the next cadence-selected validation run. */
  validationPendingTargets?: Set<Self>;
  /** Newest started cadence or root run still owing target routing; handed to its successor before supersession. */
  activeValidationRun?: { stamp: number; targets: ReadonlySet<Self> };
  /** True after a routing replaced the routed list, until the validation wave publishes it. */
  hasValidationListChanged?: boolean;
  /** Most recent result and its commit number. */
  validationResult?: {
    readonly commit: number;
    readonly issues: readonly unknown[];
  };
  /** Stable merged reads of validator and external issues. */
  combinedErrors?: Map<
    unknown,
    {
      readonly external?: readonly unknown[];
      readonly validation?: readonly unknown[];
      readonly errors: readonly unknown[];
    }
  >;
  /** External issues keyed by live node. */
  nodeErrors?: Map<unknown, readonly { dataPath: string }[]>;
  /** Own-error lists last delivered by the Form prop, keyed by their original recipients. */
  formExternalErrorGroups?: Map<Self, readonly { dataPath: string }[]>;
  /** Non-root nodes whose external issues changed since the last root rebuild; rebuilt once at exit or before the next delivery wave. */
  pendingExternalErrorNodes?: Set<unknown>;
  /** Issue references each non-root node last contributed to the root list; adoption fills it from the handed-over lists. */
  externalContributions?: Map<unknown, readonly { dataPath: string }[]>;
  /** Form context shared by every occurrence and expression in this tree; the factory supplies an empty object when none is given. */
  context: Readonly<Dictionary<unknown>>;
  /** Last committed expression inputs, keyed by live authored rule occurrence. */
  committedRuleValues?: PathKeyedMap<unknown>;
  /** Form-local allocator used by legacy round verification. */
  legacyRuleOwner?: number;
  /** Committed rule keys indexed by their source path for bounded pruning. */
  committedRuleKeysBySource?: Map<string, Set<string>>;
  /** Committed rule keys indexed by live value target for exited-subtree pruning. */
  committedRuleKeysByTarget?: Map<string, Set<string>>;
  /** Last development settlement, replaced rather than accumulated. */
  settlementTrace?: {
    /** Entry API and public write option bits. */
    readonly entry: {
      readonly api: SettlementEntryApi;
      readonly option: number;
    };
    /** Rule decisions grouped by evaluation round. */
    readonly rounds: readonly (readonly {
      readonly phase: string;
      readonly kind: string;
      readonly sourcePath: string;
      readonly targetPath: string;
      readonly previousValue: unknown;
      readonly nextValue: unknown;
      readonly result: string;
    }[])[];
    /** Last attempted rule list when derive exceeded its budget. */
    readonly budget?: readonly {
      readonly kind: string;
      readonly sourcePath: string;
      readonly targetPath: string;
      readonly result: string;
    }[];
  };
  /** Form default for automatic writes, overridden by a call's explicit bits. */
  disableAutomaticWrites?: boolean;
  /** Form default for clearing source when a node leaves the shape. */
  unsetOnInactive?: boolean;
  /** Last committed active declarations keyed by the occurrence path and kind. */
  committedDeclarationIds?: PathKeyedMap<readonly number[]>;
  /** Required real analysis shared by this tree and its settlement engine. */
  blueprint: Blueprint;
  /** Number of completed synchronous settlement calls. */
  commitNumber?: number;
  /** Changed non-load paths in the last settlement, excluding the written input. */
  refreshTargets?: Set<string>;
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
    readonly memo: NonNullable<FieldNodeRuntime<Self>['misfitsMemo']>;
    /** Row count the build left. */
    readonly size: number;
    /** `misfitPaths.mutationCount` the build read. */
    readonly mutationCount: number;
  };
  /** Settlement health retained until a form-level load. */
  diagnostics: FieldNodeDiagnostics;
  /** Single node creator used throughout this tree. */
  nodeFactory: FieldNodeFactory<Self>;
  /** Lazily retained work containers for non-reentrant settlement calls. */
  settlementScratch?: SettlementScratch<Self>;
}

/** First failure that degraded a settlement, independent of a later budget exhaustion. */
export type SettlementFailureCause =
  | 'budget'
  | 'expression'
  | 'injectTarget'
  | 'writeShape'
  | 'sharedConflict';

/** Budget whose limit stopped a settlement. */
export type SettlementBudget =
  | 'hostWheel'
  | 'derive'
  | 'transition'
  | 'recursion'
  | 'solve'
  | 'default'
  | 'inject'
  | 'materialize';

/** Name of the entry that started a settlement: a write kind, or a binding entry without one. */
export type SettlementEntryApi = `${FieldNodeWriteKind}` | 'setContext';

/** Name of the write that produced a misfit: a write kind, an automatic fill, or a gate change that re-read the source. */
export type MisfitSource = `${FieldNodeWriteKind}` | 'fill' | 'gate';
