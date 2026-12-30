import type { RecentMap } from '../../../../foundations/utils/cache/recentMap';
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

/** The latest results of one node and policy. Each part is bounded, because conditions have a multitude of combinations. */
export interface MergedResults {
  /** By the ordered merge input. */
  readonly byInput: RecentMap<string, EffectiveSchema>;
  /** By outline, so that equal results of different inputs are one object (`outlineSchema`). */
  readonly byOutline: RecentMap<string, readonly EffectiveSchema[]>;
  /** The groups of `presentation` in them, by their keys. */
  readonly presentations: RecentMap<string, readonly object[]>;
}

/** Separate memo contexts prevent runtime conflicts from bypassing static validation. */
export interface EffectiveSchemaCacheEntry {
  /** Error behavior belonging to this memo context. */
  readonly mode: EffectiveSchemaMode;
  /** Renderer atomicity predicate identity belonging to this context. */
  readonly isAtomic: BlueprintOptions['isAtomic'];
  /** What was merged lately. */
  readonly results: MergedResults;
}

/** Caller-owned effective-schema memo, separated by node and merge inputs. */
export type EffectiveSchemaMemo = WeakMap<
  BlueprintNode,
  EffectiveSchemaCacheEntry[]
>;
