import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';
import type { ObjectProjection } from '../assembleFieldProjection/objectProjection';
import type { ArrayReadings } from '../assembleFieldProjection/readArrayContribution';
import type { OrderedContributions } from '../recipes/OrderedContributions';
import type { PointerPositions } from '../assembleFieldProjection/objectRoutes';

/** Exact child lookup shared by transparent versions of a named or positional layout. */
interface DirectChildren {
  /** Read one contribution from the active version by authored ordinal. */
  readonly childAt: (ordinal: number) => ProjectedField | undefined;
  /** Public child candidates by formatted pointer token in occurrence order. */
  readonly pointerPositions: PointerPositions | undefined;
  /** Number of public children, read without building any of them. */
  readonly count: number;
}

/** The value and public container of one projection version. */
export interface ProjectionReadings {
  /** Canonical locally interpreted value. */
  readonly value: ModelValue;
  /** Canonical public contribution. */
  readonly output: ModelValue;
  /** Public children materialized only when a consumer enumerates the branch. */
  readonly publicChildren: readonly ProjectedField[];
  /** Present when ordered contributions already index the discovery frontiers. */
  readonly frontier: OrderedContributions | undefined;
  /** Recreate an untouched contribution when the observer reads it. */
  readonly readVersionChild?: (field: ProjectedField) => ProjectedField;
  /** A lookup that can be served without materializing the child list. */
  readonly directChildren: DirectChildren | undefined;
  /** Available when a published object can be read by its contributions. */
  readonly object: ObjectProjection | undefined;
  /** An untrimmed array version with separately readable own positions. */
  readonly array: ArrayReadings | undefined;
}

/** Unobserved object versions are scoped to the projected field that owns them. */
export const objectProjections = new WeakMap<ProjectedField, ObjectProjection>();

/** Untrimmed array routes retained with the projected version that owns them. */
export const arrayProjections = new WeakMap<ProjectedField, ArrayReadings>();

/** Transparent child routes before their ordered list is observed. */
export const directProjectedChildren = new WeakMap<ProjectedField, DirectChildren>();
