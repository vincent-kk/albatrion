import type {
  BlueprintNode,
  BlueprintOptions,
  EffectiveSchema,
} from '../../../../structures/blueprint';

/** Merge mode: `static` rejects empty intersections with a path; `runtime` marks them in the result. */
export type EffectiveSchemaMode = 'static' | 'runtime';

/** Effective-schema merge policies, independent of blueprint construction caching. */
export interface EffectiveSchemaOptions {
  /** Static conjunction failures throw; runtime conflicts remain schema data. */
  readonly mode?: EffectiveSchemaMode;
  /** Renderer-supplied opaque-value predicate used by group object merging. */
  readonly isAtomic?: BlueprintOptions['isAtomic'];
  /** Optional collector for path-aware static errors. */
  readonly collect?: BlueprintOptions['collect'];
}

/** Separate memo contexts prevent runtime conflicts from bypassing static validation. */
export interface EffectiveSchemaCacheEntry {
  /** Error behavior belonging to this memo context. */
  readonly mode: EffectiveSchemaMode;
  /** Renderer atomicity predicate identity belonging to this context. */
  readonly isAtomic: BlueprintOptions['isAtomic'];
  /** Ordered merge inputs mapped to immutable result records. */
  readonly schemas: Map<string, EffectiveSchema>;
}

/** Caller-owned effective-schema memo, separated by node and merge inputs. */
export type EffectiveSchemaMemo = WeakMap<
  BlueprintNode,
  EffectiveSchemaCacheEntry[]
>;
