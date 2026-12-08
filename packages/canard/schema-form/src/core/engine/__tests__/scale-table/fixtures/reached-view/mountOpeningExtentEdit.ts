import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';

/** The two width cases of an opening's load change (design-s7-u4-source-storage.md, section 4). */
export type OpeningExtentScenario = 'default-fills-under-open-box' | 'write-after-opening';

/**
 * Mount one holder whose box of n scalar children is terminal while `closed` is true; the last child has a default
 * absent from the data, so the opening write fills it in a later Solve.
 * @param width - Scalar children of the box
 * @param scenario - The opening write itself; or a write elsewhere in the next operation, after the opening
 * @returns The mounted root, the measured target, value and expected output
 */
export function mountOpeningExtentEdit(width: number, scenario: OpeningExtentScenario): ReachedViewEdit {
  const children: Record<string, AuthoredSchema> = {};
  const data: Record<string, unknown> = {};
  for (let index = 0; index < width - 1; index++) {
    children[`c${index}`] = { type: 'number' };
    data[`c${index}`] = index;
  }
  children.filled = { type: 'number', default: 7 };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        holder: {
          type: 'object',
          properties: { closed: { type: 'boolean' }, box: { type: 'object', properties: children } },
          allOf: [{ controls: { active: './closed === true' }, properties: { box: { options: { terminal: true } } } }],
        },
        other: { type: 'number' },
      },
    },
    defaultValue: { holder: { closed: true, box: data }, other: 0 },
    validationMode: ValidationMode.None,
  });
  const opened = { closed: false, box: data };
  const after = { holder: { closed: false, box: { ...data, filled: 7 } }, other: 0 };
  if (scenario === 'default-fills-under-open-box')
    return { root, path: ['holder'], reached: [['holder']], value: opened, expected: after };
  root.find('/holder')?.setValue(opened);
  return { root, path: ['other'], reached: [['other']], value: 1, expected: { ...after, other: 1 } };
}
