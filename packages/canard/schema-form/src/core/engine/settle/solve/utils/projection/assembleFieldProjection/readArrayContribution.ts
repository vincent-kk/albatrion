import { isCanonicalArrayIndex } from '../../../../../utils/paths/isCanonicalArrayIndex';

import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';

/** Known-own positions in an untrimmed array projection. */
export interface ArrayReadings {
  /** Positions owed to the input or retained extent independent of child output. */
  readonly minimumLength: number;
  /** Raw input used for extra positions. */
  readonly input: readonly ModelValue[] | undefined;
  /** Projected candidate at each named position. */
  readonly projectedChild: (position: number) => ProjectedField | undefined;
}

/**
 * Resolve an array read whose position is already guaranteed by the raw extent.
 * @param array - Versioned array contributions with no suffix mask
 * @param name - Canonical numeric own key to read
 * @param descends - Whether the observer needs a member inside the position
 * @returns Reading or absence when the array must assemble a placeholder or its full extent
 */
export function readArrayContribution(
  array: ArrayReadings,
  name: string,
  descends: boolean,
): { readonly child: ProjectedField } | { readonly value: ModelValue } | undefined {
  if (!isCanonicalArrayIndex(name)) return { value: undefined };
  const index = Number(name);
  if (index >= array.minimumLength) return undefined;
  const child = array.projectedChild(index);
  if (!child) return { value: array.input?.[index] };
  if (descends) return { child };
  const value = child.output;
  return value === undefined ? undefined : { value };
}
