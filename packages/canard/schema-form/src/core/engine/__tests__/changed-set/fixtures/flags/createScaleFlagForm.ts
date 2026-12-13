import { createFlatSchema } from '../../../scale-table/fixtures/scenarios/createFlatSchema';
import { createFlatValue } from '../../../scale-table/fixtures/scenarios/createFlatValue';
import type { Scenario } from '../../../scale-table/fixtures/scenarios/types';

/**
 * The scale flags family's form at one size: `v0`'s `visible` reads the context, `v<i>`'s reads
 * `v<i-1>`.
 * @param size - Number of flagged leaves
 * @returns Schema, load value and context
 */
export function createScaleFlagForm(size: number): Pick<Scenario, 'schema' | 'initialValue' | 'context'> {
  const schema = createFlatSchema(size);
  const properties = (schema as { properties: Record<string, object> }).properties;
  for (let index = 0; index < size; index++)
    properties[`v${index}`] = {
      type: 'number',
      controls: { visible: index === 0 ? '@.shown' : `../v${index - 1} === 0` },
    };
  return { schema, initialValue: createFlatValue(size, 0), context: { shown: true } };
}
