import type { Blueprint } from '../../blueprint';
import type { FieldPath, InstanceId } from './address';
import type { ExitResolver } from './commit';
import type { FieldMemory } from './fieldMemory';
import type { FormContext, ModelValue } from './modelData';
import type { OriginalLayout } from './originalLayout';
import type { SolveInput } from './solve';
import type { PublishedReadings, SolvedBaseline } from './solvedState';
import type { FieldSource } from './sourceState';

/**
 * Form options and resolver registrations an entry reads from its host for one operation.
 * The commit installs them in the state; no entry writes the state directly.
 */
export type OperationServices = Pick<
  SettlementState,
  'resolvers' | 'disableAutomaticWrites' | 'unsetOnInactive'
>;

/** Semantic data owned by the mounted root's record. */
export interface SettlementState {
  /** Analysis compiled for the operation's selection and discovery. */
  readonly blueprint: Blueprint;
  /** Pure condition provider supplied by the mounted host. */
  readonly predicate?: SolveInput['predicate'];
  /** Default suppression mode when the entry does not override it. */
  disableAutomaticWrites: boolean;
  /** Default behavior when a departure has no explicit authored setting. */
  unsetOnInactive: boolean;
  /** Registrations in their lifetime and registration order. */
  resolvers: readonly ExitResolver[];
  /** Ordered authored occurrence keys for replay. */
  readonly declarationOrder: readonly string[];
  /** Current caller context, even while the diagnostic view differs from the baseline. */
  context: FormContext;
  /** Raw data of the latest load, unaffected by array edits. */
  loadSnapshot: ModelValue;
  /** Edited positions aligned to their original data. */
  originalLayout?: OriginalLayout;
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
