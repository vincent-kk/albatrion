import type {
  ProjectedField,
  UnboundProjectedField,
} from '../../../types/projectedField';
import { indexDiscoveryFrontier } from '../discovery/indexDiscoveryFrontier';
import { readHandlerSchema } from '../readHandlerSchema';
import { arrayProjections, directProjectedChildren, objectProjections } from './projectionReadings';
import type { ProjectionReadings } from './projectionReadings';

/**
 * Bind lazy metadata to its field reading alone.
 * @param field - Projected data with no dependency on the working solver registers
 * @param readings - Current assembly version with separately observable values
 * @returns Projected field with metadata available to a consumer that reads it
 */
export function bindProjectedSchema(
  field: UnboundProjectedField,
  readings?: ProjectionReadings,
): ProjectedField {
  const { effective } = field;
  const projected = {
    ...field,
    get schema() {
      return readHandlerSchema(effective);
    },
  };
  if (readings) {
    Object.defineProperties(projected, {
      value: {
        get: () => readings.value,
        enumerable: true,
        configurable: true,
      },
      output: {
        get: () => readings.output,
        enumerable: true,
        configurable: true,
      },
      children: {
        get: () => readings.publicChildren,
        enumerable: true,
        configurable: true,
      },
    });
    if (readings.object) objectProjections.set(projected, readings.object);
    if (readings.array) arrayProjections.set(projected, readings.array);
    if (readings.directChildren) directProjectedChildren.set(projected, readings.directChildren);
  }
  indexDiscoveryFrontier(projected, readings?.frontier, readings?.readVersionChild);
  return projected;
}
