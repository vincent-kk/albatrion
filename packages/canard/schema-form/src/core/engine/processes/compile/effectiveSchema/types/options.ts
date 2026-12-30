import type {
  InputCount,
  InputMemo,
} from '../../../../foundations/utils/cache/inputMemo';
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
  /** The inputs of the forms that merge for a field. Without them nothing is forgotten, so a caller merges for a node once. */
  readonly inputs?: InputCount;
}

/** The kept results of one node and policy. Each part forgets between inputs, because conditions have a multitude of combinations. */
export interface MergedResults {
  /** By the ordered merge input. */
  readonly byInput: InputMemo<EffectiveSchema>;
  /** By outline, so that equal results of different inputs are one object (`outlineSchema`). */
  readonly byOutline: InputMemo<readonly EffectiveSchema[]>;
  /** The groups of `presentation` in them, by their keys. */
  readonly presentations: InputMemo<readonly object[]>;
}

/** Separate memo contexts prevent runtime conflicts from bypassing static validation. */
export interface EffectiveSchemaCacheEntry {
  /** Error behavior belonging to this memo context. */
  readonly mode: EffectiveSchemaMode;
  /** Renderer atomicity predicate identity belonging to this context. */
  readonly isAtomic: BlueprintOptions['isAtomic'];
  /** What was merged. */
  readonly results: MergedResults;
}

/** Caller-owned effective-schema memo, separated by node and merge inputs. */
export type EffectiveSchemaMemo = WeakMap<
  BlueprintNode,
  EffectiveSchemaCacheEntry[]
>;
