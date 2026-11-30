import type { Dictionary } from '@aileron/declare';

import type { SchemaFormError } from '@/schema-form/errors';

import type { FieldNodeWriteKind } from '../../types/value';
import type { SettlementFailureCause } from './runtime';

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
  /** Records whose selected declarations provide controlled properties. */
  readonly stateDirtyNodes: Set<Self>;
  /** Selected declaration ids by published node. */
  readonly selectedDeclarationIds: Map<Self, readonly number[]>;
  /** Paths whose installed source changed and their write provenance. */
  readonly changedSource: Set<string>;
  /** Most recent transport to change each source. */
  readonly sourceKinds: Map<string, FieldNodeWriteKind>;
  /** Paths whose published child collection changed. */
  readonly shapeDirtyPaths: Set<string>;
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
  /** Rule whose budget prevented completion. */
  exceededBudget?: 'solve' | 'default' | 'inject' | 'materialize';
}
