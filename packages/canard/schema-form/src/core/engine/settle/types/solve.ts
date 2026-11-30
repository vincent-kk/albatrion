import type { Blueprint, BlueprintGate } from '../../blueprint';
import type {
  DeclarationKey,
  FieldPath,
  InstanceId,
  RuleInstance,
} from './address';
import type { DerivedKey, MemoryByInstance } from './fieldMemory';
import type { FormContext, ModelData, ModelValue } from './modelData';
import type { BudgetFailure, DeclarationEvaluation } from './settlementFailure';
import type { PublishedReadings, SolvedView } from './solvedState';
import type { FieldSource, LoadProtection } from './sourceState';

/** One lifetime's inherited and spent counts by authored declaration key. */
export type LineageCounts = ReadonlyMap<DeclarationKey, number>;

/** A newly allocated lifetime and the causes whose count maxima it inherits. */
export interface CreatedInstance {
  /** Installed slot with a canonically allocated identity. */
  readonly source: FieldSource & { readonly instance: InstanceId };
  /** Causative effective writes, identified by the operation's write ordinals. */
  readonly writeOrdinals: readonly number[];
  /** Materializations or formula proposals that contributed inherited lineage. */
  readonly demands: readonly RuleInstance[];
}

/** Advance of a held formula's memory and optional source, applied by the operation. */
export interface DerivedAdvance {
  /** Field lifetime whose key or raw source changes. */
  readonly instance: InstanceId;
  /** Undefined clears the key. A throwing evaluation emits no advance for its held key. */
  readonly key: DerivedKey | undefined;
  /** Present only for a defined effective source proposal; null is a valid value. */
  readonly value?: Exclude<ModelValue, undefined>;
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
        /** Ordered lineage changes. A recursive demand is charged before its resulting creation. */
        readonly lineageAdvances: readonly (
          | {
              /** Field allocation caused by earlier writes or a charged demand. */
              readonly kind: 'created';
              /** Installed slot, new identity and the causes inherited by that identity. */
              readonly instance: CreatedInstance;
            }
          | {
              /** The selected item fold adopts a supplied position's unbound source. */
              readonly kind: 'bound';
              /** Slot holding the input before selection, even if it already is the selected slot. */
              readonly fromSlot: string;
              /** Selected binding which will own this position's source. */
              readonly toSlot: string;
              /** Identity retained from the provisional source or allocated by this solve. */
              readonly instance: InstanceId;
            }
          | {
              /** A completed solution binds this position to its selected fold. */
              readonly kind: 'itemFold';
              /** Current binding in the installed tree, if an earlier solution bound it. */
              readonly previous?: string;
              /** Selected binding to record in the tree. */
              readonly slot: string;
            }
          | {
              /** A raw write was read by another alternative than the one its shared slot names. */
              readonly kind: 'selected';
              /** Slot shared by the alternatives of one named field. */
              readonly slot: string;
              /** Template of the alternative this solution selected to read the write. */
              readonly template: FieldSource['template'];
            }
          | {
              /** Allowance consumed by declaration-demanded recursive materialization. */
              readonly kind: 'charged';
              /** Occurrence and authored declaration whose lineage is charged. */
              readonly demand: RuleInstance;
              /** Repetitions at the admitted shape after the effective writes' lineage. */
              readonly count: number;
            }
        )[];
        /** Next free mount-local identity after the completed solve. */
        readonly nextInstance: InstanceId;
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
  /** Current folds written this step, whose supplied input the selected fold takes. */
  readonly writtenItemFolds?: ReadonlyMap<string, readonly FieldSource[]>;
  /**
   * Resolve the stable slot for a binding at its current address without
   * enumerating the store. Multiple property templates at an address share a
   * slot, while different item folds at one array position have distinct slots.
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
  /** Next mount-local identity before discovery. */
  readonly nextInstance: InstanceId;
  /** Effective whole-write scopes that invalidate descendant formula keys. */
  readonly invalidatedAncestors: readonly FieldPath[];
  /** Working writes covering new places, including paths with no live node yet. */
  readonly provenance: readonly {
    /** Working scope stamped by this effective write. */
    readonly path: FieldPath;
    /** Write ordinal used when returning a newly installed lifetime. */
    readonly writeOrdinal: number;
    /** Actual supplied positions that do not incur a recursive declaration charge. */
    readonly suppliedPaths: readonly FieldPath[];
    /** Counts inherited from this write, allowing discovery within this Solve to charge correctly. */
    readonly inheritedCounts: LineageCounts;
  }[];
  /** Counts by mount-local lifetime, including temporarily departed lifetimes. */
  readonly lineage: ReadonlyMap<InstanceId, LineageCounts>;
  /** Scoped load anchors, when this operation is a load. */
  readonly load?: LoadProtection;
  /** Effective input mode, with comparison keys still advancing when writes are off. */
  readonly disableAutomaticWrites: boolean;
  /** Maximum expansion of a supplied source prefix that reached the depth guard. */
  readonly suppliedDepthLimit?: number;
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
