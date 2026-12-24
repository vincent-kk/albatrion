/** Presentation flags of a field: the static part its selections state, before any expression. */
export interface StaticFlags {
  /** `visible`: true unless a selection states false. */
  readonly visible: boolean;
  /** `readOnly`: true when a selection states it or carries the `readOnly` keyword. */
  readonly readOnly: boolean;
  /** `disabled`: true when a selection states it. */
  readonly disabled: boolean;
}
