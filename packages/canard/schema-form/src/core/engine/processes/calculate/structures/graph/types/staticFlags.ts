/** Presentation flags of a field: the static part its selections state, before any expression. */
export interface StaticFlags {
  /** `visible`: true unless a selection states false (conjunction, MODEL 38). */
  readonly visible: boolean;
  /** `readOnly`: true when a selection states it or carries the `readOnly` keyword (disjunction, MODEL 38). */
  readonly readOnly: boolean;
  /** `disabled`: true when a selection states it (disjunction, MODEL 38). */
  readonly disabled: boolean;
}
