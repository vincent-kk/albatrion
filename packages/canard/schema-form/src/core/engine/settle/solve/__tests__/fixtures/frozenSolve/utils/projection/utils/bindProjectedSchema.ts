// Frozen from 5d8267fd8 for the independent Solve oracle.
import type {
  ProjectedField,
  UnboundProjectedField,
} from '../../../../../../types/projectedField';
import { readHandlerSchema } from '../readHandlerSchema';

/**
 * Bind lazy metadata to its field reading alone.
 * @param field - Projected data with no dependency on the working solver registers
 * @returns Projected field with metadata available to a consumer that reads it
 */
export function bindProjectedSchema(
  field: UnboundProjectedField,
): ProjectedField {
  return {
    ...field,
    get schema() {
      return readHandlerSchema(field.effective);
    },
  };
}
