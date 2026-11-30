import type { Dictionary, Fn, Nullable } from '@aileron/declare';

import type { SchemaFormError } from '../../../../errors';
import type {
  BlueprintChildEntry,
  BlueprintNode,
  EffectiveSchema,
} from '../../blueprint';
import type { DeriveState, DeriveTraceEntry } from '../../derive';
import type {
  ArrayArrangePlan,
  Distribution,
  FieldNodeRecord,
  InactiveSlotBaseline,
  InactiveSlotOverlay,
  SettlementBudget,
  SettlementEntryApi,
  SettlementFailureCause,
  SettlementScratch,
} from '../../record';
import type { FieldNodeWriteKind } from '../../types/value';
import type { StorageTarget } from '../../utils/paths/resolveStorageTargets';
import type { DependencyPresenceMemo } from '../utils/dependencies/trie/DependencyIndex';
import type { GateDecision, GateOccurrence } from '../utils/gates/type';
import type { DirtyPathSet } from '../utils/scratch/DirtyPathSet';
import type { CandidateInput } from './candidateInput';
import type { FixedFirstLoadPreparation } from './fixedFirstLoad';
import type { GateHostView } from './gateHostView';
import type { GateSelectionRound } from './gateSelectionRound';
import type { GateWheelFrame, RelocatedGateReads } from './gateWheel';
import type { PendingPresenceTemplate } from './pendingPresenceTemplate';
import type { PresenceQueryCursor } from './presenceQueryCursor';
import type { CompactedSlotSources } from './slots';
import type { SplitBucket } from './splitRegistration';
import type { WriteRange } from './writeRange';

/** Virtual child names indexed by their real sibling's host template and field. */
export type VirtualReferenceIndex = ReadonlyMap<
  BlueprintNode,
  ReadonlyMap<string, readonly string[]>
>;

/** Last compared projection references for one retained child in a settlement. */
export interface ProjectionBaseline {
  /** Effective schema before its first change or at the last presence comparison. */
  schema: EffectiveSchema;
  /** Emitted value before its first schema change or at the last comparison. */
  outputValue: unknown;
}

/** Call-local evidence of one admitted static push; it never outlives its settlement. */
export interface ArrayAppendProof<Self extends FieldNodeRecord<Self>> {
  /** Live static branch array receiving the new last position. */
  host: Self;
  /** Item count before the push; the new position's index. */
  count: number;
  /** Analyzed child edge of the new position; absent for an extras-only append. */
  entry?: BlueprintChildEntry;
  /** Static effective schema the new child must carry; absent without a child edge. */
  schema?: EffectiveSchema;
  /** Tail-only proposal: the new slot alone, applied at offset `count`. */
  plan: Extract<ArrayArrangePlan, { kind: 'slots' }>;
  /** Host stored value before the push, an array of `count` slots. */
  value: unknown;
  /** Children array published by the tail application. */
  children?: Nullable<readonly Self[]>;
  /** Root load snapshot published by the tail application. */
  snapshot?: unknown;
  /** First value assembled through the append hint. */
  assembledValue?: unknown;
  /** Cleared when a selection-time check fails; later phases then use the general path. */
  isValid: boolean;
}

/** Call-local evidence of one admitted static pop or remove of the last position; it never outlives its settlement. */
export interface ArrayPopProof<Self extends FieldNodeRecord<Self>> {
  /** Live static branch array losing its last position. */
  host: Self;
  /** Item count before the pop; the removed position is `count - 1`. */
  count: number;
  /** Tail-only proposal: no slot, applied at offset `count - 1`, reporting the removed value. */
  plan: Extract<ArrayArrangePlan, { kind: 'slots' }>;
  /** Host stored value before the pop, an array of `count` slots. */
  value: unknown;
  /** Children array published by the tail application. */
  children?: Nullable<readonly Self[]>;
  /** Root load snapshot published by the tail application. */
  snapshot?: unknown;
  /** First value assembled through the truncate hint. */
  assembledValue?: unknown;
  /** Cleared when a selection-time check fails; later phases then use the general path. */
  isValid: boolean;
}

/** Call-local evidence of one admitted static middle remove or insert; it never outlives its settlement. */
export interface ArraySpliceProof<Self extends FieldNodeRecord<Self>> {
  /** Live static branch array whose tail from `index` is re-keyed. */
  host: Self;
  /** Item count before the splice. */
  count: number;
  /** Removed or inserted position; positions before it keep their nodes, keys and slots. */
  index: number;
  /** Analyzed child edge of the inserted position; absent for a removal. */
  entry?: BlueprintChildEntry;
  /** Static effective schema the inserted child must carry; absent for a removal. */
  schema?: EffectiveSchema;
  /** Proposal reporting the removed value or the new length; an insert's only slot carries its value. */
  plan: Extract<ArrayArrangePlan, { kind: 'slots' }>;
  /** Children array published by the splice application. */
  children?: Nullable<readonly Self[]>;
  /** Length of the settlement's path-change list after the splice application renamed the tail. */
  pathChanges?: number;
  /** Cleared when a selection-time check fails; selection then uses the general path. */
  isValid: boolean;
}

/** Source channels captured at the first automatic write to a live binding. */
export interface RetainedSource<Self> {
  /** Source at the write boundary, including an absent value. */
  readonly source: unknown;
  /** Extras at the write boundary, including an absent value. */
  readonly extras: unknown;
  /** Host input still awaiting distribution at the write boundary. */
  readonly distribution?: Distribution;
  /** Whether the most recent accepted write selects the boundary channels. */
  shouldUseBaseline: boolean;
  /** Whether an automatic input wrote the node's own channels. */
  hasAutomaticWrite?: boolean;
  /** Last accepted input order at this live binding, or zero for caller input. */
  writeOrder?: number;
  /** Origin inherited by reinterpretation of the same accepted input. */
  writeOrigin?: Distribution['writeOrigin'];
  /** Final post-policy right attached to this actual live binding. */
  postPolicyInput?: CandidateInput;
  /** Post-policy inputs physically owned by this exit, keyed at their addressed candidate. */
  exitInputs?: Map<BlueprintNode, Map<string, CandidateInput>>;
  /** Structure captured before the first automatic array write. */
  array?: RetainedArraySources<Self>;
  /** Highest rank already placed directly into an inactive candidate. */
  latestSlotWriteOrder?: number;
  /** Baseline and active retained decisions for this host's inactive bindings. */
  slots?: Map<BlueprintChildEntry, RetainedSlotSource<Self>>;
}

/** Structure and input-only bindings of one automatically written array. */
export interface RetainedArraySources<Self> {
  /** Bindings in effect before any automatic shortening or growth. */
  readonly previousItems: Self[];
  /** Length at the automatic write boundary. */
  readonly previousItemCount: number;
  /** Whether the boundary bindings have already been reconnected. */
  isRestored?: boolean;
  /** Earliest index retired by shrinking this array in the settlement. */
  retiredFrom: number;
}

/** A changed inactive binding's immutable baseline and current exit selection. */
export interface RetainedSlotSource<Self> {
  /** Published binding before the first automatic slot mutation. */
  baseline?: InactiveSlotBaseline<Self>;
  /** Rank of the latest value already placed in this exact slot. */
  writeOrder?: number;
  /** Named parent input for a candidate that has yet to receive a live occurrence. */
  namedInput?: InactiveSlotOverlay;
  /** Named input eligible to be applied after the owner's exit policy. */
  postPolicyInput?: CandidateInput;
  /** Whether a named slot input owns the final selected retained source. */
  selectsNamedSource?: boolean;
}

/** One synchronous write's work list and deferred failures. */
export interface SettlementContext<Self extends FieldNodeRecord<Self>> {
  /** Mount-only fixed shape witnesses; cleared before returning to the dispatcher. */
  fixedFirstLoad?: FixedFirstLoadPreparation<Self>;
  /** Prepared occurrence owners touched by this settlement, invalidated on failure. */
  preparedStaticHosts?: Set<Self>;
  /** Dynamic cleanup names captured before each host wheel's fixed start. */
  preparedStaticPriorNames?: Map<Self, readonly string[]>;
  /** Previous dynamic membership witnesses, scoped to this settlement's presence comparisons. */
  presenceSelections?: Map<
    Self,
    {
      readonly childrenByName: Readonly<Dictionary<Self>>;
      readonly names: readonly string[];
    }
  >;
  /** Complete gate inputs shared only across identical host projection intervals. */
  gateHostViews?: Map<string, GateHostView>;
  /** Traversal results live only with this settlement context. */
  dependencyPresenceMemo?: DependencyPresenceMemo;
  /** Live root reached through the record boundary. */
  root: Self;
  /** Emitted root reference from the preceding committed shape. */
  previousOutputValue: unknown;
  /** Successful exit results, retained only for this settlement and applied after source capture. */
  inactiveValueOverrides?: Map<Self, unknown>;
  /** Whether live bindings have post-policy rights to supersede. */
  hasRevivedSourceDecisions?: boolean;
  /** Live rule marking may supersede rights on the channels it reaches. */
  isMarkingLiveRule?: boolean;
  /** First pre-move address per moved node, built once by an exit resolver. */
  inactivePathOrigins?: Map<Self, string>;
  /** Binding context from the preceding committed shape. */
  previousContext?: Readonly<Dictionary<unknown>>;
  /** Original caller target, excluded from refresh targets. */
  target: Self;
  /** Entry origin retained for later transition rules. */
  kind: FieldNodeWriteKind;
  /** Binding delivery origin, independent of replacement or merge semantics. */
  source?: FieldNodeWriteKind;
  /** Call-ordered origins, resolved by the final write covering each path. */
  writeOrigins?: readonly WriteRange[];
  /** Input refreshes due to a completed formula rewriting an effective caller value. */
  formulaRefreshPaths?: readonly string[];
  /** Public bit mask retained for the development trace entry. */
  option: number;
  /** Binding entry name when the settlement has no public write kind. */
  entryApi?: Extract<SettlementEntryApi, 'setContext'>;
  /** Declaration hosts whose context reads started this settlement. */
  contextOwners?: readonly string[];
  /** Whether this analysis contains any authored gate. */
  hasGates: boolean;
  /** Admitted whole-write generation, cleared before falling back to path work. */
  writeEpoch?: number;
  /** Verify-only independent dirty membership from the marking input log. */
  writeEpochShadow?: DirtyPathSet;
  /** Hosts whose direct child identity or projected output value may have changed. */
  presenceHosts?: Set<Self>;
  /** Latest actual dependency reads of relocated occurrences in this settlement. */
  relocatedReads?: Map<GateOccurrence, RelocatedGateReads>;
  /** Every decision of this settlement in evaluation order; a host round checks the entries it appended. */
  decisionLog?: GateDecision<Self>[];
  /** Retained child projection baselines grouped by their existing host wheel. */
  projectionBaselines?: Map<Self, Map<Self, ProjectionBaseline>>;
  /** Emitted child paths whose identity or projected output value changed in this settlement. */
  changedPresence?: Set<string>;
  /** Ancestor prefixes accumulated only when a new presence path is added. */
  presencePrefixes?: Set<string>;
  /** Insertion-ordered paths added to changedPresence in this settlement. */
  presenceLog?: string[];
  /** Insertion-ordered ancestors added to presencePrefixes in this settlement. */
  presencePrefixLog?: string[];
  /** Incremental presence query progress, isolated by evaluation location. */
  presenceQueryCursors?: Map<string, PresenceQueryCursor>;
  /** Logical evaluation clock, advanced only in a gate-bearing settlement. */
  presenceClock?: number;
  /** Latest gate evaluation round start for each live host in this call. */
  presenceRoundStarts?: Map<Self, number>;
  /** Latest dirty computation start for each live node in this call. */
  presenceComputeStarts?: Map<Self, number>;
  /** Monotone registration version used to recheck non-shape-dirty ancestors. */
  presenceRegistrations?: number;
  /** Unbound readers deduplicated by query phase and template until expansion. */
  presenceTemplates?: Map<string, PendingPresenceTemplate>;
  /** Record-mode proof counters; shipping skip mode never allocates this record. */
  presenceMetrics?: {
    /** Dirty node computations per live path, excluding immediately returned no-op calls. */
    computes: Map<string, number>;
    /** Ancestor batches reconsidered after a registration version change. */
    ancestorRechecks: number;
    /** Non-shape-dirty branches handed to the bounded host wheel. */
    ancestorWheels: number;
    /** Calls to the presence identity comparison. */
    calls: number;
    /** Presence reader candidates inserted during lookup and deferred expansion. */
    ownerInsertions: number;
    /** Incremental location-watch probes, excluding source invalidation queries. */
    indexLookups: number;
  };
  /** Record-mode counters of the round-end decision comparison; shipping skip mode never allocates this record. */
  redecideMetrics?: {
    /** Decisions compared with their current reads at host round ends. */
    checks: number;
    /** Extra host rounds asked for because a compared decision read changed values. */
    rounds: number;
  };
  /** Proof that this call is one admitted static push, consulted by selection, assembly and alignment. */
  arrayAppend?: ArrayAppendProof<Self>;
  /** Proof that this call is one admitted static pop, consulted by selection, assembly and alignment. */
  arrayPop?: ArrayPopProof<Self>;
  /** Proof that this call is one admitted static middle remove or insert, consulted by selection. */
  arraySplice?: ArraySpliceProof<Self>;
  /** First-load postorder awaiting independent leaf fill before its only assembly. */
  initialOutputs?: Self[];
  /** Cached reverse references, absent for a blueprint without virtual nodes. */
  virtualReferenceIndex: Nullable<VirtualReferenceIndex>;
  /** Call-local suppression after explicit bits override the form default. */
  isAutomaticWriteSuppressed: boolean;
  /** Load boundary whose current shape begins a new appearance lifetime. */
  loadScope?: Self;
  /** Whole-replacement boundary whose subtree keeps only the written source per path. */
  replacementScope?: Self;
  /** Real sibling paths replaced by a caller write through a virtual node. */
  virtualReplacementPaths?: string[];
  /** Target virtual slots admitted at public call entry, independent of later gate changes. */
  virtualWriteTargets?: readonly StorageTarget<Self>[];
  /** Nodes newly present after calculation or reset by this load. */
  enteredNodes: Set<Self>;
  /** Reused pending occurrences whose sources must remain visible to fills. */
  revivedNodes: Set<Self>;
  /** Nodes detached from the previous shape during this call. */
  exitedNodes: Set<Self>;
  /** Nodes absent in a middle round and eligible for same-instance reentry. */
  pendingExits: Map<string, Self>;
  /** Host-to-child pending counts, shared with scratch after the first exit. */
  pendingExitPaths?: Map<string, Map<string, number>>;
  /** Scratch owner receives the lazily allocated pending-path index. */
  pendingExitScratch?: SettlementScratch<Self>;
  /** Array items removed by length, without exit policy. */
  perishedNodes: Set<Self>;
  /** Exits whose selecting gate threw and therefore cannot clear their subtree. */
  throwingGateExits?: Set<Self>;
  /** Incremented by each thrown gate evaluation to identify its selecting edge. */
  gateExceptionVersion?: number;
  /** Actual inputs of the current host wheel; nested compute calls save and restore it. */
  gateWheelFrame?: GateWheelFrame;
  /** Per-host eligibility and watched values for the current wheel round only. */
  gateSelectionRounds?: Map<Self, GateSelectionRound>;
  /** Restore the verify-only dirty observer even when a settlement throws. */
  restoreGateSelectionDirty?: Fn;
  /** Monotone clock shared by every source registration call site. */
  registrationEpoch?: number;
  /** Latest source registration hit of each immutable split bucket. */
  splitHitEpochs?: Map<SplitBucket, number>;
  /** Latest registration generation applied to a living split owner. */
  splitMarks?: Map<string, number>;
  /** Verify-only full-registration history, retained for the complete settlement. */
  registrationShadow?: {
    dirtyPaths: DirtyPathSet;
    shape: Set<string>;
    owners: Set<string>;
    isRegistering: boolean;
    supplementInsertions: number;
    restore: Fn;
  };
  /** Only the independent verification pass takes the old source registration path. */
  isShadowRegistration?: boolean;
  /** Active declaration choices published only after this call commits. */
  selectedDeclarationIds: Map<Self, readonly number[]>;
  /** Original inputs retained for effective-list interpretation. */
  writtenInputs: Map<Self, unknown>;
  /** Host inputs that must reach children during this settlement. */
  distributedInputs: Map<Self, Distribution>;
  /** Wrong-kind branch hosts eligible for conditional caller clearing. */
  wrongKindHosts: Set<Self>;
  /** Changed owners keyed by actual binding lifetime, with candidate and structure channels below each owner. */
  retainedSources?: Map<Self, RetainedSource<Self>>;
  /** Most recent order for a new automatic write in this settlement. */
  retainedWriteOrder?: number;
  /** Earlier counts of arrays touched in the current fill traversal. */
  fillArrayCounts?: Map<Self, number>;
  /** Only a fill invocation collects per-round array growth evidence. */
  isCollectingFillArrayCounts?: boolean;
  /** A restored baseline structure needs occurrence-index synchronization. */
  hasRestoredArrayStructure?: boolean;
  /** Initial array lengths for non-load snapshot alignment. */
  arrayCounts: Map<Self, number>;
  /** Existing source moves from candidate-bearing structural plans, retained only for this call. */
  rekeyedArrayMoves?: Map<
    Self,
    readonly {
      /** Old source-slot address, including slots whose record is recreated. */
      previous: string;
      /** Surviving destination, absent for a truly destroyed source slot. */
      current?: string;
    }[]
  >;
  /** Reindexed node and descendant paths, without event delivery. */
  pathChanges: { node: Self; previous: string; current: string }[];
  /** Nodes whose missing input received a default during this call. */
  filledNodes: Set<Self>;
  /** Whether shape updates belong to reversible automatic transition work. */
  isInTransition: boolean;
  /** Caller source-change membership before restoring each fresh retained clone. */
  slotRestoredSource?: Map<Self, boolean>;
  /** Exit-only plans; private retained clones consume them before this call ends. */
  compactedSlotSources?: Map<Self, CompactedSlotSources<Self>>;
  /** Whether marking is currently applying a transition write. */
  isAutomatic: boolean;
  /** True when the current transition round changed either state channel. */
  hasAutomaticChanged: boolean;
  /** Paths scheduled by the write and the blueprint dependency index. */
  dirtyPaths: Set<string>;
  /** Dirty descendant paths and their direct child names by ancestor. */
  dirtyChildrenByParent: Map<string, Map<string, string>>;
  /** Declaration-owner paths scheduled in this settlement by reverse dependencies or `@`. */
  dependencyOwnerPaths: Set<string>;
  /** Array items whose own decisions changed; each recomposes its own schema without its parent's wheel. */
  ownSchemaPaths?: Set<string>;
  /**
   * Schemas that retained children held before a host wheel reset them to its start schema.
   * The child holds and computes under the start schema during the wheel's first round; its
   * first selection (or, unreselected, the end of that pass) consumes the entry and records
   * only a change in content against this schema, so a child that returns to it gets no
   * record, schema event or reselection of its own children.
   */
  wheelPriorSchemas?: Map<Self, EffectiveSchema>;
  /** Hosts whose declarations or children require a new gate/shape selection. */
  shapeDirtyPaths: Set<string>;
  /** Source paths actually changed during marking. */
  changedSource: Set<string>;
  /** Nodes whose calculated value or shape changed. */
  changedNodes: Set<Self>;
  /** Selecting hosts whose completed entries have not yet been assembled. */
  pendingOutputs?: Set<Self>;
  /** Nodes visited by calculation before final state-key publication. */
  stateDirtyNodes: Set<Self>;
  /** Effective schema before this write for nodes visited by a gate wheel. */
  originalSchemas: Map<string, EffectiveSchema>;
  /** Call-local baselines and consumed edges, allocated only for rule-bearing trees. */
  deriveState?: DeriveState<Self>;
  /** Number of applied derive write rounds throughout this settlement. */
  deriveRounds?: number;
  /** Development rule decisions grouped by round. */
  traceRounds?: DeriveTraceEntry[][];
  /** Last budget-exceeding attempt's rule names. */
  deriveBudgetRules?: readonly DeriveTraceEntry[];
  /** All failure occurrences in order, deduplicated only on recomputation. */
  failures?: SchemaFormError[];
  /** Recorded occurrence identities; only recomputation of one identity is merged. */
  failureKeys?: Set<string>;
  /** First failure's cause, independent of later budget exhaustion. */
  cause?: SettlementFailureCause;
  /** Exhausted host rounds handed to the later budget phase. */
  hostWheelExceeded?: number;
  /** The exhausted transition or recursion budget, when applicable. */
  exceededBudget?: SettlementBudget;
  /** Number of rounds spent at the exhausted budget. */
  iterations?: number;
}
