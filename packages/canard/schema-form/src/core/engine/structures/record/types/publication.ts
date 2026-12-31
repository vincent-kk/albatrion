import type { Dictionary } from '@aileron/declare';

import type { SchemaFormError } from '@/schema-form/errors';

import type { NodeStrategy } from '../../../foundations/types/strategy';
import type { FieldNodeWriteKind } from '../../../foundations/types/value';
import type { SettlementBudget, SettlementFailureCause } from './runtime';

/** Public changes captured between the first and last completed member. */
export interface Publication<Self> {
  /** Root owning the event queue. */
  readonly root: Self;
  /** Entry whose address attributes a member failure. */
  readonly target: Self;
  /** Original kind used for fallback provenance. */
  readonly kind: FieldNodeWriteKind;
  /** Starting output used by detached reads. */
  readonly previousOutputValue: unknown;
  /** Starting context used by detached reads. */
  readonly previousContext?: Readonly<Dictionary<unknown>>;
  /** Moved public nodes and their paths before and after this member. */
  readonly pathChanges: { node: Self; previous: string; current: string }[];
  /** Live nodes that may have changed published data. */
  readonly changedNodes: Set<Self>;
  /** Strategy before the first changed member, allocated only for records that switch. */
  previousStrategies?: Map<Self, NodeStrategy>;
  /**
   * Records at or below which other records edit the data than before, allocated only while validator issues are in effect: those that
   * go on for a retired one, and an array whose items came under other declarations.
   */
  reassignedNodes?: Set<Self>;
  /** Records that appeared in this boundary. */
  readonly enteredNodes: Set<Self>;
  /** Existing records visited by an applied reset in this boundary. */
  resetNodes?: Set<Self>;
  /** Records retired in this boundary. */
  readonly exitedNodes: Set<Self>;
  /** Paths whose installed source changed and their write provenance. */
  readonly changedSource: Set<string>;
  /** Most recent transport to change each source. */
  readonly sourceKinds: Map<string, FieldNodeWriteKind>;
  /** Load scopes whose interaction and misfit readings must be republished. */
  readonly loadScopes: Set<Self>;
  /** Errors retained in this member for direct callers. */
  failures?: SchemaFormError[];
  /** Member-local declaration failure identities. */
  failureKeys?: Set<string>;
  /** Classification of the first failure in this member or completed batch edge. */
  cause?: SettlementFailureCause;
  /** Phase whose budget prevented completion. */
  exceededBudget?: SettlementBudget;
  /** Evaluation cap a loop reached when its budget prevented completion; absent for other budgets. */
  iterations?: number;
}
