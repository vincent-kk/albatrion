import type { ReadProtectionTypes } from '../../../types/sourceState';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Bind typed initial addresses to their provisional selection.
 * @param root - Projection for the equation being evaluated
 * @returns Selected kinds at an address, with absence for opaque keys
 */
export const readProjectedProtectionTypes = (
  root: ProjectedField,
): ReadProtectionTypes => {
  const readField = (path: ProjectedField['source']['path']) => {
    let field: ProjectedField | undefined = root;
    for (const token of path)
      field =
        field?.loadChildren?.get(token) ??
        field?.children.find(
          ({ source, isLive }) => isLive && source.path.at(-1) === token,
        );
    return field;
  };
  const readTypes: ReadProtectionTypes = (path) => readField(path)?.types;
  readTypes.readStrategy = (path) => {
    const field = readField(path);
    return readSlotStrategy(field?.source, field?.strategy);
  };
  return readTypes;
};
