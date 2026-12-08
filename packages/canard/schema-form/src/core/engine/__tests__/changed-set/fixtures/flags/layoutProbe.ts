import type { ProjectedField } from '../../../../settle/solve/types/projectedField';

/** Listener the layout mock calls with the projection root at the end of every layout. */
export const layoutProbe: {
  /** Called once per finished layout of any Solve. */
  onLayout?: (root: ProjectedField) => void;
} = {};
