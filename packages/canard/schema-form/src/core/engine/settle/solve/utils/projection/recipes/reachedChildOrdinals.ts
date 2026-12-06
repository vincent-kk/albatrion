/** Candidate edit frontiers attached to exact assembly lookup objects. */
export const reachedChildOrdinals = new WeakMap<object, {
  readonly length: number;
  readonly ordinals: readonly number[];
}>();
