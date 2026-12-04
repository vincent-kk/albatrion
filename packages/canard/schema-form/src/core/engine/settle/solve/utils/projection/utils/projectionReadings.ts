import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';
import type { ObjectProjection } from '../assembleFieldProjection/objectProjection';
import type { ArrayReadings } from '../assembleFieldProjection/readArrayContribution';

/** The value and public container of one projection version. */
export interface ProjectionReadings {
  /** Canonical locally interpreted value. */
  readonly value: ModelValue;
  /** Canonical public contribution. */
  readonly output: ModelValue;
  /** Available when a published object can be read by its contributions. */
  readonly object: ObjectProjection | undefined;
  /** An untrimmed array version with separately readable own positions. */
  readonly array: ArrayReadings | undefined;
}

/** Unobserved object versions are scoped to the projected field that owns them. */
export const objectProjections = new WeakMap<ProjectedField, ObjectProjection>();

/** Untrimmed array routes retained with the projected version that owns them. */
export const arrayProjections = new WeakMap<ProjectedField, ArrayReadings>();
