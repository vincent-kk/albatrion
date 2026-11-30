import type { Dictionary } from '@aileron/declare';

import type { SchemaFormError } from '@/schema-form/errors';

import type { FieldNodeWriteKind } from '../../types/value';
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
  /** Records that appeared in this boundary. */
  readonly enteredNodes: Set<Self>;
  /** Records retired in this boundary. */
  readonly exitedNodes: Set<Self>;
  /** Paths whose installed source changed and their write provenance. */
  readonly changedSource: Set<string>;
  /** Most recent transport to change each source. */
  readonly sourceKinds: Map<string, FieldNodeWriteKind>;
  /**
   * Stored source, at the end of the boundary, of each field whose own input wrote or relayed in it, by path; a
   * virtual group's is the tuple of its members' stored sources. A later member that changes the source at a path
   * removes the entry before recording its own.
   */
  readonly emissionSources: Map<string, unknown>;
  /** Value each field's own input wrote in the boundary, by path; removed with its `emissionSources` entry. */
  readonly writtenEmissions: Map<string, unknown>;
  /** Paths whose stored source is their input's last emission; set by delivery before it queues events. */
  ownEmissions?: ReadonlySet<string>;
  /** Load scopes whose surviving nodes need refresh. */
  readonly loadScopes: Set<Self>;
  /** Nodes whose input was replaced by the first formula evaluation. */
  readonly refreshPaths: Set<string>;
  /** Errors retained in this member for direct callers and diagnostics. */
  failures?: SchemaFormError[];
  /** Member-local declaration failure identities. */
  failureKeys?: Set<string>;
  /** Classification for the first failure in this member. */
  cause?: SettlementFailureCause;
  /** Phase whose budget prevented completion. */
  exceededBudget?: SettlementBudget;
  /** Evaluation cap a loop reached when its budget prevented completion; absent for other budgets. */
  iterations?: number;
}
