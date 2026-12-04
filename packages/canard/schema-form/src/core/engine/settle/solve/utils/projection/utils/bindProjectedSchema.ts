import type {
  ProjectedField,
  UnboundProjectedField,
} from '../../../types/projectedField';
import { indexDiscoveryFrontier } from '../discovery/indexDiscoveryFrontier';
import { readHandlerSchema } from '../readHandlerSchema';

/**
 * Bind lazy metadata to its field reading alone.
 * @param field - Projected data with no dependency on the working solver registers
 * @returns Projected field with metadata available to a consumer that reads it
 */
export function bindProjectedSchema(
  field: UnboundProjectedField,
): ProjectedField {
  const { effective } = field;
  const projected = {
    ...field,
    get schema() {
      return readHandlerSchema(effective);
    },
  };
  indexDiscoveryFrontier(projected);
  return projected;
}
