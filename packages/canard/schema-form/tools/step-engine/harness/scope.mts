/** Counts of one scope (a test or a whole file). */
export interface Scope {
  attached: number;
  core: number;
  product: number;
  features: Record<string, number>;
  /** Roots that received an entry call in this scope, by engine (a test's roots). */
  touchedCore: number;
  touchedProduct: number;
  touched: WeakSet<object>;
  opNotImplemented: Record<string, number>;
  /** Entry calls for a root that was never mounted (no route): sent to the product, counted. */
  unrouted: number;
  /** Must stay 0: a routed root whose settlement state belongs to the other engine. */
  switched: number;
}
