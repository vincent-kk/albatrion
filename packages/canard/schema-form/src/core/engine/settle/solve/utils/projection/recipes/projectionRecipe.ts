import type { LoadRoutes } from '../assembleFieldProjection/indexLoadChildren';
import type { BlueprintChildEntry } from '../../../../../blueprint';
import type { StaticChoices } from '../../../../../types/staticChoices';
import type { FieldPath } from '../../../../types/address';
import type { ModelValue } from '../../../../types/modelData';
import type { LoadProtection } from '../../../../types/sourceState';
import type {
  ProjectedField,
  UnboundProjectedField,
} from '../../../types/projectedField';
import type { ProjectionParent } from '../../../types/projectionParent';
import type { solveFieldProjection } from '../solveFieldProjection';
import type { ProjectionState } from '../../../types/projectionState';
import type { ObjectRoutes } from '../assembleFieldProjection/objectRoutes';
import type { ArrayRoutes } from '../assembleFieldProjection/indexArrayRoutes';
import type { ModelObject } from '../../../types/modelObject';
import type { OrderedContributions } from './OrderedContributions';

/** Selection already bound to a precise prefix and immutable source supply. */
export interface ChildBindingObservation {
  readonly input: ProjectionState['input'];
  readonly decisions: ProjectionState['decisions'];
  readonly revision: number;
  readonly collected: boolean | undefined;
  readonly supplied: ModelValue;
  readonly selection: ReturnType<typeof solveFieldProjection>;
  readonly parent: ProjectionParent;
  readonly load: LoadProtection | undefined;
}

/** Authored routes at one typed child position of a selected branch. */
export interface ChildRoute {
  /** Contribution index independent of numeric array rank or absent tuple positions. */
  readonly ordinal?: number;
  /** Invocation-local binding memo that remains with this route only within the layout. */
  bindingObservation?: ChildBindingObservation;
  /** Rebind this route to the requesting layout's sources before reading it. */
  readonly usesInstalledSources?: true;
  /** Full typed path used by source membership. */
  readonly path: FieldPath;
  /** Occurrence order, including the current child position. */
  readonly rank: readonly number[];
  /** All authored bindings contributing to selection at the child position. */
  readonly bindings: readonly {
    readonly entry: BlueprintChildEntry;
    readonly parent: ProjectionParent;
  }[];
}

/** Latest contribution and original supplied portion for one branch position. */
export interface ChildContribution {
  /** Concrete address available without resolving a stored candidate reading. */
  readonly pointer?: string;
  /** Raw token in the same parent, available before opening the binding. */
  readonly token?: FieldPath[number];
  /** Binding inputs inherited from the selected branch. */
  readonly route: ChildRoute;
  /** What the branch supplied when this child was projected. */
  readonly supplied: ModelValue;
  /** Child before a virtual field's tuple is composed. */
  readonly field: ProjectedField;
}

/** Reassembly inputs for a branch with a fixed own interpretation at one layout. */
export interface BranchRecipe {
  /** Metadata and source aliases from the same register projection as the children. */
  readonly facts: UnboundProjectedField;
  /** Ordered child contributions, including inactive or alternate bindings. */
  readonly contributions: OrderedContributions;
  /** Object assembly uses names even when their child is inactive or deferred. */
  readonly entries: readonly BlueprintChildEntry[];
  /** Coordinates shared by successive named versions. */
  readonly objectRoutes?: ObjectRoutes;
  /** Typed positional contribution order shared by compatible array versions. */
  readonly arrayRoutes?: ArrayRoutes;
  /** Typed source paths indexed for load-protection reads. */
  readonly loadRoutes?: LoadRoutes;
  /** Accepted input supplying the same immutable named routes. */
  readonly objectInput?: ModelObject;
  /** Child positions requiring new identities on each branch replay. */
  readonly replayChildren: ReadonlySet<number>;
  /** Selected output masks and key priority. */
  readonly choices: StaticChoices;
  /** Original source reader. Arrays reconstruct a fresh raw container on each read. */
  readonly readHeld: (state: ProjectionState) => ModelValue;
  /** Selected branch kind. */
  readonly kind: 'object' | 'array';
  /** Raw array length before descendants supply their output contributions. */
  readonly inputLength: number | undefined;
  /** Retained positions admitted independently of installed raw extent. */
  readonly retainedCount: number;
  /** Load supplied by the original grouping, if present. */
  readonly load: LoadProtection | undefined;
}

/** Reuse evidence indexed by field within one local register table. */
export type ProjectionRecipes = WeakMap<ProjectedField, ProjectionRecipe>;

/** Selection evidence and optional branch replay for a projected occurrence. */
export interface ProjectionRecipe {
  /** Decisions read by this occurrence, including metadata-only gates. */
  readonly gateKeys: ReadonlySet<string> | undefined;
  /** Replay inputs when this occurrence assembles a stable branch. */
  readonly branch?: BranchRecipe;
  /** An unreached scalar can share its contribution until its own dependencies change. */
  readonly isStableLeaf?: true;
}

/** Register invalidation and the addresses named by the equation graph. */
export interface ProjectionChange {
  /** Direct affected field addresses. */
  readonly targets: ReadonlySet<string>;
  /** Condition register whose changed decision invalidates selected facets. */
  readonly decision?: string;
  /** All projections affected by a decision are included in the target addresses. */
  readonly hasCompleteDecisionTargets?: true;
}
