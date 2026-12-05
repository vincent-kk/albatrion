/** Candidate edit frontiers attached to exact assembly lookup objects. */
export const reachedChildOrdinals = new WeakMap<object, {
  readonly origin: object;
  readonly ordinals: readonly number[];
}>();
