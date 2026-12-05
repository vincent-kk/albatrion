import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import { createFlatValue } from '../scenarios/createFlatValue';
import {
  type DefaultScenario,
  createDefaultScenario,
} from '../scenarios/defaultScenarios';
import { requireNode } from '../scenarios/requireNode';
import { createDefaultWork, defaultMeasurement } from './defaultWork';

/**
 * Measure a load or a fixed-reach write through the mounted engine.
 * @param scenario - The shape and operation to exercise
 * @param size - Width or depth of the growing part
 * @returns Observed work and public result, or the depth cap before construction
 */
export function measureDefaultScenario(
  scenario: DefaultScenario,
  size: number,
) {
  const input = createDefaultScenario(scenario, size);
  if (!input) return undefined;
  const { schema, expected } = input;
  const errors: unknown[] = [];
  const mount = () =>
    nodeFromJSONSchema({
      jsonSchema: schema,
      // The write samples a settled width without paying for unrelated default fills in setup.
      defaultValue: scenario === 'leaf-write' ? createFlatValue(size, 1) : {},
      disableAutomaticWrites: scenario === 'automatic-off',
      validationMode: ValidationMode.None,
      errorReporter: {
        hasConsumer: () => true,
        report(error) {
          errors.push(error);
        },
      },
    });
  const leafRoot = scenario === 'leaf-write' ? mount() : undefined;
  const leaf = leafRoot ? requireNode(leafRoot, '/v0') : undefined;
  const counts = createDefaultWork();
  defaultMeasurement.current = counts;
  try {
    const root = leafRoot ?? mount();
    leaf?.setValue(2);
    return { counts, output: root.value, expected, errors };
  } finally {
    defaultMeasurement.current = undefined;
    defaultMeasurement.isProtectionWrite = false;
  }
}
