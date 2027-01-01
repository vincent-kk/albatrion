/** Internal datum retained by ordinary declaration copies and omitted by JSON serialization. */
export const REFERENCE_SETTING_PRIORITY = Symbol.for('@canard/schema-form.referenceSettingPriority');

/** Precedence of a plain setting within a reference chain. */
export interface ReferenceSettingPriority {
  /** Authored address at which the first reference enters. */
  readonly holder: string;
  /** Field rank with declarations of the same property or item position aligned. */
  readonly rank: readonly number[];
  /** Reference hops at each child or fragment level, from the holder inward. */
  readonly referenceDepths: readonly number[];
}
