import type { Blueprint, BlueprintGate } from '../../blueprint';
import type {
  DeclarationKey,
  FieldPath,
  InstanceId,
  RuleInstance,
} from './address';
import type { CausalOrigin, LineageCounts } from './budget';
import type { DerivedKey, MemoryByInstance } from './fieldMemory';
import type { FormContext, ModelData, ModelValue } from './modelData';
import type { BudgetFailure, DeclarationEvaluation } from './settlementFailure';
import type { PublishedReadings, SolvedBaseline, SolvedView } from './solvedState';
import type { FieldReading } from './solvedState';
import type { SourceCandidates, SourceTransition } from './sourceCandidate';
import type {
  FieldSource,
  LoadProtection,
  StrategyOpening,
} from './sourceState';
import type { WriteBirths } from './writeStep';

export type { LineageCounts } from './budget';

/** A newly allocated lifetime and the causes whose count maxima it inherits. */
export interface CreatedInstance {
  /** Installed slot with a canonically allocated identity. */
  readonly source: FieldSource & { readonly instance: InstanceId };
  /** Lineage fixed when the new lifetime was created. */
  readonly lineage: LineageCounts;
}

/** Advance of a held formula's memory and optional source, applied by the operation. */
export interface DerivedAdvance {
  /** Field lifetime whose key or raw source changes. */
  readonly instance: InstanceId;
  /** Undefined clears the key. A throwing evaluation emits no advance for its held key. */
  readonly key: DerivedKey | undefined;
  /** Present for an effective source replacement, including a restored empty load place. */
  readonly value?: ModelValue;
}

/**
 * The occurrences one Solve computed or changed, each named by the canonical pointer of its
 * projected field. `computed` and `registerTargets` are unions over every layout and sweep of the
 * Solve, a superset of the net change that a reader visiting each named occurrence may rely on.
 * Membership is the journal; iteration order follows the computation and carries no meaning, so a
 * reader orders the members by its own key.
 */
export interface SolveJournal {
  /**
   * Occurrences whose projected field was computed in this Solve, in any of its layouts: bound
   * by the projector, refreshed by a branch repair, or reassembled from a reopened container row.
   * A field backed by its checkpoint row without recomputation is absent.
   */
  readonly computed: ReadonlySet<string>;
  /**
   * Targets of the gate and formula registers that changed at an evaluation in any layout of
   * this Solve, including a register that changed back later in the Solve.
   */
  readonly registerTargets: ReadonlySet<string>;
  /** Live occurrences whose lifetime the preceding row directory did not hold. */
  readonly entered: ReadonlySet<string>;
  /** Lifetimes live in the preceding row directory and absent now, by their preceding pointer. */
  readonly departed: ReadonlySet<string>;
  /** Lifetimes live in both whose publication position holds another lifetime than before. */
  readonly moved: ReadonlySet<string>;
}

/**
 * Complete calculation or budget diagnostic, with evaluation outcomes in occurrence order.
 * The operation compares completed solutions using their published readings.
 */
export type SolveResult = Readonly<{
  /** Evaluation outcomes, including successful attempts that clear earlier failures. */
  readonly evaluations: readonly DeclarationEvaluation[];
}> &
  (
    | {
        /** A completed solution may be passed to reactions. */
        readonly kind: 'solved';
        /** Complete view for reactions and commit. */
        readonly view: SolvedView;
        /** Effective formula results and memory advances for the completed solution. */
        readonly derivedAdvance: readonly DerivedAdvance[];
        /**
         * The occurrences this Solve computed and the directory and register changes it made.
         * The product's Solve always returns it; only a comparison solver that the schedule
         * judges substitute for `solve` (the frozen copy) keeps no journal and leaves it out.
         */
        readonly journal?: SolveJournal;
        /** Ordered lineage changes. A recursive demand is charged before its resulting creation. */
        readonly lineageAdvances: readonly (
          | {
              /** Field allocation caused by earlier writes or a charged demand. */
              readonly kind: 'created';
              /** Installed slot, new identity and the causes inherited by that identity. */
              readonly instance: CreatedInstance;
            }
          | {
              /** Change the working source at an aligned occurrence. */
              readonly kind: 'transition';
              readonly change: SourceTransition;
              readonly source: FieldSource;
            }
          | {
              /** Attach node type and selected row to the installed source. */
              readonly kind: 'selected';
              readonly source: FieldSource;
            }
          | {
              /** Allowance consumed by declaration-demanded recursive materialization. */
              readonly kind: 'charged';
              /** Occurrence and authored declaration whose lineage is charged. */
              readonly demand: RuleInstance;
              /** Repetitions at the admitted shape after the effective writes' lineage. */
              readonly count: number;
              /** First lifetime on the causal chain to charge this declaration. */
              readonly origin: CausalOrigin;
              /** Total charges of the same declaration from this origin. */
              readonly volume: number;
            }
        )[];
        /** Next free mount-local identity after the completed solve. */
        readonly nextInstance: InstanceId;
        /** Next admitted budget layer after recursive discovery. */
        readonly budgetLayer: number;
      }
    | {
        /** A failed solve cannot be passed to reactions as a complete solution. */
        readonly kind: 'budget';
        /** Cause and participants of the exhausted allowance. */
        readonly failure: BudgetFailure;
        /** Last complete sweep, for the public boundary if the first Solve failed. */
        readonly diagnostic: PublishedReadings;
      }
  );

/** Read-only data and pure providers sufficient to evaluate one solution. */
export interface SolveInput {
  /**
   * Uses the canonical finite template graph shared with mounted records.
   * Solve expands recursive occurrences and admits the declared children of a selected container.
   */
  readonly blueprint: Blueprint;
  /** Current form context, including authored pure functions. */
  readonly context: FormContext;
  /**
   * Installed store after this step's writes, keyed by stable slot. An adapter
   * can read frozen sources lazily over records. Solve uses keyed reads.
   */
  readonly sources: ReadonlyMap<string, FieldSource>;
  /** Current source changes and the stable mount-local owner of reusable bindings. */
  readonly canonicalBindings?: {
    /** Live mount key, replaced when its working solution is abandoned. */
    readonly owner: object;
    /** Completed readings of the preceding checkpoint. */
    readonly previous?: SolvedBaseline;
    /** New comparison keys or tombstones since the preceding Solve. */
    readonly keyEdits?: ReadonlyMap<InstanceId, DerivedKey | undefined>;
    /** Whether the current effective mode differs from the preceding checkpoint. */
    readonly isModeChanged?: boolean;
    /** Latest source edit per changed slot since the previous binding pass. */
    readonly edits: ReadonlyMap<string, FieldSource | undefined>;
    /** Departures and source advances installed after the preceding Solve. */
    readonly installedEdits?: ReadonlyMap<string, FieldSource | undefined>;
    /** Keep the selectable relation and inverse index edits for checkpoint recovery. */
    readonly registerProjectionUndo?: (restore: () => void, undoIndices?: () => void) => void;
  };
  /** Caller checkpoint, used to restore an occurrence that finishes inactive. */
  readonly callerSources?: ReadonlyMap<string, FieldSource>;
  /** Displaced working sources, scoped to the operation. */
  readonly candidates?: SourceCandidates;
  /**
   * Resolve the stable slot for a binding at its current address without
   * enumerating the store. Each property or position has one slot under its current owner.
   * The lookup must be deterministic and free of side effects. All answers
   * are fixed for the duration of this Solve, including provisional bindings.
   * @param path - Current token address, empty for the root
   * @param template - Selected or provisional template at this address
   * @param parentSlot - Owning binding, absent at the root
   * @returns Stable slot for this binding, including an unmaterialized slot
   */
  readonly resolveSourceSlot: (
    path: FieldPath,
    template: FieldSource['template'],
    parentSlot?: string,
  ) => string;
  /** Working keys and flags immediately before evaluation. */
  readonly memory: MemoryByInstance;
  /** Lifetimes live in the preceding solution, empty on first mount or within a reset scope. */
  readonly previouslyLiveInstances: ReadonlySet<InstanceId>;
  /** Exact working payloads of terminals in the preceding complete solution. */
  readonly terminalSources?: ReadonlyMap<
    string,
    NonNullable<FieldReading['terminalSource']>
  >;
  /** Opening inputs already distributed during the operation. */
  readonly strategyOpenings?: ReadonlyMap<string, StrategyOpening>;
  /** Next mount-local identity before discovery. */
  readonly nextInstance: InstanceId;
  /** Effective whole-write scopes that invalidate descendant formula keys. */
  readonly invalidatedAncestors: readonly FieldPath[];
  /** Working writes covering new places, including paths with no live node yet. */
  readonly provenance: readonly {
    /** Working scope stamped by this effective write. */
    readonly path: FieldPath;
    /** Effective payload before retained keys are merged into it. */
    readonly suppliedValue?: ModelValue;
    /** Replacement, merge or default rule used to apply the payload. */
    readonly mode?: 'replace' | 'merge' | 'fill';
    /** Actual supplied positions that do not incur a recursive declaration charge. */
    readonly suppliedPaths: readonly FieldPath[];
    /** Counts inherited from this write, allowing discovery within this Solve to charge correctly. */
    readonly inheritedCounts: LineageCounts;
  }[];
  /** Effective caller payloads remain available if a later reaction changes selection. */
  readonly callerProvenance?: SolveInput['provenance'];
  /** Birth ancestry of installed lifetimes. */
  readonly lineage: ReadonlyMap<InstanceId, LineageCounts>;
  /** Own charges through the preceding completed Solve or reaction. */
  readonly spentLineage?: ReadonlyMap<InstanceId, LineageCounts>;
  /** Next ordinal of an admitted budget layer. */
  readonly budgetLayer?: number;
  /** Join of the effective writes of the current step. */
  readonly stepLineage?: LineageCounts;
  /** Allocations stamped while effective writes are applied. */
  readonly writeBirths?: WriteBirths;
  /** Spent volume by origin and declaration through the preceding completed step. */
  readonly originVolumes?: ReadonlyMap<
    CausalOrigin,
    ReadonlyMap<DeclarationKey, number>
  >;
  /** Scoped load anchors, when this operation is a load. */
  readonly load?: LoadProtection;
  /** Lifetimes whose selected default was refused and no longer holds a formula in this load. */
  readonly refusedDefaults?: ReadonlySet<InstanceId>;
  /** Effective input mode, with comparison keys still advancing when writes are off. */
  readonly disableAutomaticWrites: boolean;
  /** Pure schema predicate; an unavailable provider or clause admits neither branch. */
  readonly predicate?: (
    condition: ModelData,
    value: ModelValue,
    gate: BlueprintGate,
  ) => boolean | undefined;
}

/**
 * Calculate one complete solution or the last sweep at exhaustion.
 * @param input - Installed store, working memory and preceding liveness from one mount
 * @returns The computed view and its advances, or the diagnostic sweep and budget cause
 * @remarks The engine test "Solve leaves installed sources untouched" compares
 * raw values, presence, extras and extent of preexisting slots before and after
 * Solve, including when a declaration throws or a budget expires. A new instance
 * may take over its retained source in the returned creation.
 */
export type Solve = (input: SolveInput) => SolveResult;
