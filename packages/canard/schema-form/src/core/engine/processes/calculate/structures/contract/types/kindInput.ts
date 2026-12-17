/** A JSON kind the model distinguishes. */
export type Kind =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'null';

/** Kinds a contribution states for its target. */
export interface KindsInput {
  /** Accepted kinds in authored order. */
  readonly names: readonly Kind[];
  /** True when `type` is authored; false when the kinds are inferred from structure or literals. An inferred list never narrows kinds already established. */
  readonly explicit: boolean;
  /** True when the row these kinds select can hold children. */
  readonly branchable: boolean;
}
