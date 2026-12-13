import type { Blueprint } from '../../blueprint';
import type { InactiveValueResolver } from '../../types/controls';
import type { StoreOverlay } from '../utils/sources/StoreOverlay';
import type { FieldPath, InstanceId } from './address';
import type { MemoryByInstance } from './fieldMemory';
import type { DeclarationEvaluation } from './settlementFailure';
import type {
  PublishedReadings,
  SolvedBaseline,
  SolvedView,
} from './solvedState';
import type { FieldSource, StrategyOpening } from './sourceState';

/** Departure resolver whose registration follows the field lifetime. */
export interface ExitResolver {
  /** Lifetime that owns the registration. */
  readonly instance: InstanceId;
  /** A defined result replaces the kept source. Reads are from the last commit. */
  readonly resolver: InactiveValueResolver;
}

/** Scoped store edit owned by commit, with the policy that permits it. */
export interface CommitSourceEdit {
  /**
   * Store binding and the exact source to persist there. New slots from an array
   * departure replacement have no instance until Solve admits them.
   */
  readonly source: FieldSource;
  /**
   * Commit rule authorizing the edit. The guard checks each reason against
   * the latest complete liveness, caller checkpoint, and installed extent.
   */
  readonly reason: 'restoreCallerSource' | 'departure' | 'emptyItem';
  /** A departure write cleared or replaced this array's installed membership. */
  readonly endsArraySlots?: true;
}

/** Exactly one commit outcome. The operation has already selected its checkpoint. */
export type CommitInput =
  | {
      /** A completed solution, including the first-solution checkpoint. */
      readonly kind: 'solved';
      /**
       * Which completed solution the operation selected: `final` after the loop ends, `firstSolved`
       * when a budget error commits the first solved state as it is, with no departure treated.
       */
      readonly checkpoint: 'final' | 'firstSolved';
      /** Analysis of branch storage for departure replacements. */
      readonly blueprint: Blueprint;
      /** Last successful commit, retained independently of working records. */
      readonly baseline: SolvedBaseline;
      /** Selected complete solution, including reset predicates. */
      readonly solved: SolvedView;
      /** Lifetimes live in at least one completed solution through the selected checkpoint. */
      readonly completedLiveInstances: ReadonlySet<InstanceId>;
      /** Working keys, marks and interaction flags at the selected checkpoint. */
      readonly memory: MemoryByInstance;
      /**
       * Store at the selected checkpoint after applying its derived advances, keyed
       * by slot. Reads can be frozen lazily over records without materialization.
       */
      readonly sources: ReadonlyMap<string, FieldSource>;
      /** Openings distributed through the chosen checkpoint, for retained-source rollback. */
      readonly strategyOpenings?: ReadonlyMap<string, StrategyOpening>;
      /**
       * Caller-only checkpoint by slot, before automatic rules. A lazy adapter
       * supplies frozen values from that version regardless of later record writes.
       */
      readonly callerSources: ReadonlyMap<string, FieldSource>;
      /** Resolver registrations in authored or registration order. */
      readonly resolvers: readonly ExitResolver[];
      /**
       * Invoke a resolver in the mounted entry guard.
       * @typeParam Result - Resolved retained value
       * @param resolver - Synchronous authored resolver
       * @returns Its ordinary return value after refusing any public write
       */
      readonly runResolver?: <Result>(resolver: () => Result) => Result;
      /** Record a cyclic resolver result in this operation's warning sequence. */
      readonly refuseValue?: (path: string) => void;
      /** Scope of any load for this commit. */
      readonly loadScopes: readonly FieldPath[];
      /** Effective input option controlling departure replacements. */
      readonly disableAutomaticWrites: boolean;
      /** Form fallback when no departing field owns a selected setting. */
      readonly unsetOnInactive: boolean;
    }
  | {
      /** The operation has already restored caller-only sources and incoming memory. */
      readonly kind: 'firstSolveFailed';
      /** Last complete sweep, published until a later successful commit. */
      readonly diagnostic: PublishedReadings;
    };

/** Persistence owned by commit. Ordinary source writes are handled by the operation. */
export type CommitChanges =
  | {
      /** Always replaces the last successful baseline and clears any diagnostic view. */
      readonly kind: 'solved';
      /** Stored last successful baseline for the next operation. */
      readonly baseline: SolvedBaseline;
      /** Committed memory with inactive keys and marks forgotten. */
      readonly memory: MemoryByInstance;
      /** Exact store edits selected by the permitted commit rules. */
      readonly sources: readonly CommitSourceEdit[];
      /** Committed strategy bindings and the tombstones of consumed descendants. */
      readonly strategySources?: StoreOverlay<string, FieldSource>;
    }
  | {
      /** Publishes diagnostic readings while preserving the last successful baseline and memory. */
      readonly kind: 'firstSolveFailed';
      /** Stored diagnostic view used by the edge and public reads. */
      readonly diagnostic: PublishedReadings;
    };

/** Output forwarded to the edge after the commit has stored its fields. */
export interface CommitResult {
  /** Public endpoint for value, output, type and liveness comparisons. */
  readonly published: PublishedReadings;
  /** Clears to map by identity to final paths at the enclosing batch or feedback edge. */
  readonly clearedInteractions: readonly InstanceId[];
  /** Outcomes from evaluating commit predicates and resolvers. */
  readonly evaluations: readonly DeclarationEvaluation[];
}

/**
 * Apply and store the selected commit rules.
 * @param input - Completed settlement checkpoint or failed-first-solve diagnostic
 * @param storeCommit - Capability restricted to storing commit fields and permitted source edits
 * @returns A committed public endpoint and facts the edge needs for later delivery
 * @remarks The engine test "only commit rules can edit sources during commit"
 * checks that every raw-source diff has exactly one authorized reason.
 * A restoration uses the caller checkpoint for an inactive slot under the
 * restoration policy. A departure uses the prior selected setting for a lifetime
 * that was live at entry and left by the selected checkpoint. An empty-item
 * edit installs null only for an empty installed non-nullable leaf position.
 * A failed first Solve emits no source edit or successful baseline update.
 */
export type Commit = (
  input: CommitInput,
  storeCommit: (changes: CommitChanges) => void,
) => CommitResult;
