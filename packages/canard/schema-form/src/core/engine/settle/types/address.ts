/** Absolute model address. Object keys are strings and array positions are nonnegative integers. */
export type FieldPath = readonly (string | number)[];

/** Mount-local lifetime identity, allocated once and retained when an item moves. */
export type InstanceId = number;

/** Canonical authored occurrence, including its resource, keyword and control slot. */
export type DeclarationKey = string;

/** One rule occurrence charged independently for each field lifetime. */
export interface RuleInstance {
  /** Lifetime in this mount, including a retired lifetime with outstanding charges. */
  readonly instance: InstanceId;
  /** Authored key shared by repeated uses of the same declaration. */
  readonly declaration: DeclarationKey;
  /** Authored schema pointer for diagnostics. */
  readonly schemaPath: string;
}
