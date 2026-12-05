import type { ProjectedField } from '../../../types/projectedField';

/** Version reads reuse children already materialized by native output assembly. */
export const readOccupiedChild = new WeakMap<object, (ordinal: number) => ProjectedField | undefined>();
