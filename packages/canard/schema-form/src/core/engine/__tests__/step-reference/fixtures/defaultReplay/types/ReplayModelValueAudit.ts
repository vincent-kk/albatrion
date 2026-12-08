import type { TaintCrossing } from '../createTaintJudge';

/** Optional replay evidence linking model-value returns to putative crossings and engine holders. */
export interface ReplayModelValueAudit {
  /** Count of observed object returns by registered producer and product module. */
  readonly returns: Record<string, number>;
  /** Model values encountered through both an internal origin and a consumer. */
  readonly exemptions: (TaintCrossing & { readonly producer: string })[];
  /** A tapped value also stored as an engine container. */
  readonly containers: { readonly producer: string; readonly origin: string }[];
  /** Crossings of package-wide shared empty containers. */
  readonly constants: (TaintCrossing & { readonly constant: string })[];
}
