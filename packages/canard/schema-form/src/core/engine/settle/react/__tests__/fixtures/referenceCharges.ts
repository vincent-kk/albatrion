/** Budget keys inspected by the reference while one injection layer runs. */
export const referenceCharges: {
  /** Active layer's log, absent outside the reference injection call. */
  attempts?: Set<string>;
} = {};
