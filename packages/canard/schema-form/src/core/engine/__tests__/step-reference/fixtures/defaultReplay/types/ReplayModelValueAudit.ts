import type { TaintCrossing } from '../createTaintJudge';

/** Optional replay evidence linking model-value returns to putative crossings and engine holders. */
export interface ReplayModelValueAudit {
  /** Count of observed object returns by registered producer and product module. */
  readonly returns: Record<string, number>;
  /** Eligible executions keyed by product file and anchor index, including primitive results. */
  readonly anchors: Record<string, number>;
  /** Non-plain leaves admitted below an eligible producer result. */
  readonly nonPlainLeaves: { readonly producer: string; readonly constructorName: string }[];
  /** Non-plain producer leaves with a constructor outside the allowed kinds. */
  readonly rejectedLeaves: { readonly producer: string; readonly constructorName: string }[];
  /** Model values encountered at a consumer, with an internal origin when reached. */
  readonly exemptions: (Pick<TaintCrossing, 'step' | 'holder'> & { readonly origin: string | undefined; readonly producer: string })[];
  /** A tapped value also stored as an engine container. */
  readonly containers: { readonly producer: string; readonly origin: string }[];
  /** Crossings of package-wide shared empty containers. */
  readonly constants: (TaintCrossing & { readonly constant: string })[];
}
