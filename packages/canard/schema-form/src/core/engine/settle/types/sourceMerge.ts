import type { BlueprintNode } from '../../blueprint';
import type { NodeStrategy } from '../../types/strategy';
import type { ModelValue } from './modelData';
import type { FieldSource } from './sourceState';

/** An authorized merge's comparison value and the named effects on its source. */
export interface SourceMerge {
  /** Result over the working reading, including unnamed published keys. */
  readonly value: ModelValue;
  /** Aligned slot strategy used for both comparison and installation. */
  readonly strategy: NodeStrategy | undefined;
  /** Compound path-owned storage and declared keys touched by this merge. */
  readonly object?: {
    /** Layouts supplying object and array routes at this binding. */
    readonly branches: readonly BlueprintNode[];
    /** Complete raw extras or the whole object when no child layout is present. */
    readonly stored: Readonly<Record<string, ModelValue>>;
    /** Child effects ordered by declaration, including explicit clears. */
    readonly children: readonly {
      readonly template: BlueprintNode;
      readonly source: FieldSource;
      readonly layouts: readonly BlueprintNode[];
      readonly merge: SourceMerge;
    }[];
  };
}
