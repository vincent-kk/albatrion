/** Where a declaration stands among the others of a field. */
export interface Standing {
  /** Its rank. The target of a `$ref` and its place share one, and so do the first property of either. */
  readonly rank: readonly number[];
  /**
   * The references followed to it at each level (`ReferenceSettingPriority.referenceDepths`), which tell such two apart; empty
   * outside a reference with a setting beside it.
   */
  readonly depths: readonly number[];
}
