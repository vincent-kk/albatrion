import type { FieldNode } from '@/schema-form/core/surface';

import type {
  InactiveResolver,
  Schema,
  Settlement,
} from '../step-reference/types';

/** Caller actions that settle at one boundary. */
export type Action =
  | Settlement
  | { kind: 'form-reset'; value: unknown }
  | { kind: 'input'; path: string; value: unknown };

/** Engine or reference input at a public delivery boundary. */
export type ProbeOperation =
  | Action
  | { kind: 'batch'; writes: readonly Action[] }
  | { kind: 'reload-output' };

/** Same authored input and workload for both executions. */
export interface ProbeForm {
  /** Stable input identifier used to replay a failure. */
  name: string;
  /** Declarations passed unchanged to both executions. */
  schema: Schema;
  /** Initial data used at mount. */
  data: unknown;
  /** Initial form context, including fixture callbacks. */
  context?: Readonly<Record<string, unknown>>;
  /** Ordered operations after mount. */
  operations?: readonly ProbeOperation[];
  /** Addresses whose lifetime is observable across consecutive live boundaries. */
  identityPaths?: readonly string[];
  /** Judge reload against the model when its projection allows a new fill. */
  compareReloadToReference?: boolean;
  /** Resolvers registered on live occurrences after mounting, in the supplied order. */
  inactiveResolvers?: readonly { path: string; resolve: InactiveResolver }[];
  /** Supplies the imperative callback witness with an engine-only entry. */
  bindEngine?: (root: FieldNode | undefined) => void;
}

/** One invocation of an authored or registered resolver in a boundary. */
export interface DepartureCall {
  /** Address of the departing field at the preceding commit. */
  path: string;
  /** Authored control or registration ordinal in the fixture. */
  resolver: string;
}

/** Per-address observations shared by both paths. */
export interface PathReading {
  /** Value returned through the node's own getter. */
  value: unknown;
  /** Effective types in declaration order. */
  types: readonly unknown[];
  /** Output emitted from this occurrence. */
  output: unknown;
}

/** Readings taken immediately after a member of an open batch. */
export interface BatchMemberReading {
  /** Root output published by the member. */
  output: unknown;
  /** Live field addresses and their published misfit flags, sorted by address. */
  misfit: readonly (readonly [string, boolean])[];
}

/** One independently comparable discrepancy. */
export interface Difference {
  /** Index in the operation log, including the initial load. */
  operation: number;
  /** Channel being compared. */
  channel: string;
  /** Affected occurrence, or root for form-wide observations. */
  path: string;
  /** Address of the getter when a nested value identifies the discrepancy. */
  readAt?: string;
  /** Engine observation. */
  engine: unknown;
  /** Model observation. */
  reference: unknown;
}
