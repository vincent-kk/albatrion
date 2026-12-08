import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';

/** The two width cases of the child range comparison (design-s7-u4-child-range-final.md, Decision 4). */
export type ChildRangeScenario = 'open-boxes-under-holder' | 'wide-sibling-containers';

/** Children of each wide container: the count at which a range takes its object form. */
const wideChildren = 64;

/**
 * Mount one width case of the child range comparison.
 * @param width - Boxes under the holder, or sibling containers of 64 children each
 * @param scenario - n boxes, terminal while closed, then the one parent write that opens them all (its later Solves
 * re-project the opened boxes); or n containers of 64 children, then a whole-parent write changing one leaf of one
 * container
 * @returns The mounted root, the measured target, value and expected output
 */
export function mountChildRangeEdit(width: number, scenario: ChildRangeScenario): ReachedViewEdit {
  const properties: Record<string, AuthoredSchema> = {};
  const value: Record<string, unknown> = {};
  if (scenario === 'open-boxes-under-holder') {
    const allOf: AuthoredSchema[] = [];
    const opened: Record<string, unknown> = {};
    for (let index = 0; index < width; index++) {
      properties[`closed${index}`] = { type: 'boolean' };
      properties[`box${index}`] = { type: 'object', properties: { p: { type: 'number', default: index }, q: { type: 'string' } } };
      allOf.push({ controls: { active: `./closed${index} === true` }, properties: { [`box${index}`]: { options: { terminal: true } } } });
      value[`closed${index}`] = true;
      value[`box${index}`] = { q: 'a' };
      opened[`closed${index}`] = false;
      opened[`box${index}`] = { q: 'a' };
    }
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { holder: { type: 'object', properties, allOf } } },
      defaultValue: { holder: value },
      validationMode: ValidationMode.None,
    });
    const expected = { holder: Object.fromEntries(Object.entries(opened).map(([key, entry]) =>
      [key, key.startsWith('box') ? { p: Number(key.slice(3)), q: 'a' } : entry])) };
    return { root, path: ['holder'], reached: [['holder']], value: opened, expected };
  }
  const container: AuthoredSchema = {
    type: 'object',
    properties: Object.fromEntries(Array.from({ length: wideChildren }, (_, index) => [`k${index}`, { type: 'number' }])),
  };
  const filled = (seed: number) => Object.fromEntries(Array.from({ length: wideChildren }, (_, index) => [`k${index}`, seed]));
  for (let index = 0; index < width; index++) {
    properties[`c${index}`] = container;
    value[`c${index}`] = filled(index);
  }
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { holder: { type: 'object', properties } } },
    defaultValue: { holder: value },
    validationMode: ValidationMode.None,
  });
  const next = { ...value, c0: { ...filled(0), k0: -1 } };
  return { root, path: ['holder'], reached: [['holder']], value: next, expected: { holder: next } };
}
