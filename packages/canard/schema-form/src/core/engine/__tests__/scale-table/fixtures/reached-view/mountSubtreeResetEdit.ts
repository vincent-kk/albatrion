import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import { scenarios } from '../scenarios/scenarios';
import type { ReachedViewEdit } from './ReachedViewEdit';

/**
 * Mount the scale table's subtree-reset scenario and measure the reset of its 16-field scope to the load snapshot.
 * @param width - Number of flat siblings outside the reset scope
 * @returns Mounted root after the dirtying write, the scope as target, the reset and the expected output
 */
export function mountSubtreeResetEdit(width: number): ReachedViewEdit {
  const scenario = scenarios['subtree-reset'](width);
  const root = nodeFromJSONSchema({
    jsonSchema: scenario.schema,
    defaultValue: scenario.initialValue,
    validationMode: ValidationMode.None,
  });
  const expected = root.outputValue;
  const scope = root.find('/scope');
  if (!scope) throw new Error('Missing reset scope');
  scope.setValue(Object.fromEntries(Object.keys(Reflect.get(Object(expected), 'scope') ?? {}).map((key) => [key, 1])));
  return { root, path: ['scope'], reached: [['scope']], value: undefined, expected, apply: (target) => target.resetSubtree() };
}
