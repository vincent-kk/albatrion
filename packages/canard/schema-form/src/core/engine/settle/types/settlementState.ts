import type { Blueprint } from '../../blueprint';
import type { FieldPath, InstanceId } from './address';
import type { ExitResolver } from './commit';
import type { FieldMemory } from './fieldMemory';
import type { ModelData, ModelValue } from './modelData';
import type { SolveInput } from './solve';
import type { PublishedReadings, SolvedBaseline } from './solvedState';
import type { FieldSource } from './sourceState';

/** Semantic data owned by the mounted root's record. */
export interface SettlementState {
  /** Analysis compiled for the operation's selection and discovery. */
  readonly blueprint: Blueprint;
  /** Pure condition provider supplied by the mounted host. */
  readonly predicate?: SolveInput['predicate'];
  /** Default suppression mode when the entry does not override it. */
  readonly disableAutomaticWrites: boolean;
  /** Default behavior when a departure has no explicit authored setting. */
  readonly unsetOnInactive: boolean;
  /** Registrations in their lifetime and registration order. */
  readonly resolvers: readonly ExitResolver[];
  /** Ordered authored occurrence keys for replay. */
  readonly declarationOrder: readonly string[];
  /** Current caller context, even while the diagnostic view differs from the baseline. */
  context: Readonly<Record<string, ModelData>>;
  /** Loaded raw data aligned by array membership edits. */
  loadSnapshot: ModelValue;
  /** Raw values at stable bindings. */
  readonly sources: Map<string, FieldSource>;
  /** Lifetime-owned persistent comparison and interaction state. */
  readonly memory: Map<InstanceId, FieldMemory>;
  /** Last successful endpoint used by the next settlement. */
  baseline: SolvedBaseline;
  /** Public endpoint after a failing first solve. */
  diagnostic?: PublishedReadings;
  /** Next identity allocated only by a successful calculation. */
  nextInstance: InstanceId;
  /** Last addresses for retired references that can still issue a public call. */
  readonly retired: Map<InstanceId, FieldPath>;
  /**
   * Operation-local guard for a running handler or resolver.
   * @param path - First public write attempted in this invocation
   */
  refuseCallbackWrite?: (path: string) => void;
}
