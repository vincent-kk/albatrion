import type { ProjectedField } from '../../../types/projectedField';

/** The distinct consumer-specific children of an indexed discovery branch. */
interface DiscoveryFrontier {
  /** Descendant branches with an outstanding array expansion, in layout order. */
  readonly arrays?: readonly ProjectedField[];
  /** Branches with a recursive request, including the ancestors that supply lineage. */
  readonly recursive?: readonly ProjectedField[];
  /** Public branches with a possible trailing array mask. */
  readonly trimmed?: readonly ProjectedField[];
}

/** Indexed projection frontiers live exactly as long as their projected field. */
export const discoveryFrontiers = new WeakMap<ProjectedField, DiscoveryFrontier>();
