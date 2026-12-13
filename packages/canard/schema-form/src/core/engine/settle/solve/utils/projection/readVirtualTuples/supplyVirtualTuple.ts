import type { ModelValue } from '../../../../types/modelData';
import type { ProjectedField } from '../../../types/projectedField';

/**
 * Supply a virtual observation without changing its output contribution.
 * @param child - Candidate for a virtual tuple reading
 * @param readMember - Returns the last admitted physical reading of each member name
 * @returns This field or its separately owned public tuple
 */
export function supplyVirtualTuple(
  child: ProjectedField,
  readMember: (name: string) => ModelValue,
): ProjectedField {
  const names = child.template.fields;
  return child.isLive && names !== undefined
    ? { ...child, value: names.map(readMember) }
    : child;
}
