/** Internal datum retained by ordinary declaration copies and omitted by JSON serialization. */
export const REFERENCE_SETTING_PRIORITY = Symbol.for('@canard/schema-form.referenceSettingPriority');

/** Precedence of a plain setting within a reference chain. */
export interface ReferenceSettingPriority {
  /** Authored address at which the first reference enters. */
  readonly holder: string;
  /** Field rank with named-property positions within the chain aligned. */
  readonly rank: readonly number[];
  /** Number of reference hops since entering the current fragment. */
  readonly referenceDepth: number;
}
