import type { ProjectedField } from '../../../types/projectedField';
import { readHandlerSchema } from '../readHandlerSchema';

/**
 * Bind lazy metadata to its field reading alone.
 * @param field - Projected data with no dependency on the working solver registers
 * @returns Projected field with metadata available to a consumer that reads it
 */
export function bindProjectedSchema(
  field: Omit<ProjectedField, 'schema'>,
): ProjectedField {
  return {
    ...field,
    get schema() {
      const { template, declarations, selected, types } = field;
      return readHandlerSchema(template, declarations, selected, types);
    },
  };
}
