import type {
  StoredSourceAddress,
} from '../../../../../../structures/blueprint';
import type {
  StoredDerivation,
  StoredVirtualTarget,
} from '../../../../utils/features/storedDerivation';
import type { createReferenceResolver } from '../../references/createReferenceResolver';

/** An authored contributor at a fixed resource-relative location. */
export interface OpaqueLocation extends StoredDerivation {
  /** JSON Pointer within the original authored document. */
  readonly path: string;
}

/** Resolve a reference in its authored resource without expanding descendants. */
export type ResolveOpaqueReference = (
  reference: string,
  holder: string,
) => ReturnType<ReturnType<typeof createReferenceResolver>>;

/** Shared template memo and reference resolver for one opaque host. */
export interface OpaqueSourceAnalysis {
  /** Finite templates indexed by sequences of authored declarations. */
  readonly templates: Map<string, StoredSourceAddress>;
  /** Resolve a reference in the complete authored document. */
  readonly resolve: ResolveOpaqueReference;
}

/** Direct child addressing at one authored opaque template. */
export interface OpaqueSourceChildren {
  /** All authored contributors to the parent data address. */
  readonly declarations: readonly OpaqueLocation[];
  /** End of the fixed prefix and cache key for every repeated position. */
  readonly fixed: number;
  /** Virtual targets and direct virtual derivations. */
  readonly groups: readonly StoredVirtualTarget[];
  /** Child templates already bound at a property, position or tail. */
  readonly children: Map<string | number, StoredSourceAddress>;
}
