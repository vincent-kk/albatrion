import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../types/jsonSchema';
import { ValidationMode } from '../../../../types/state';
import type { ReachedViewEdit } from './ReachedViewEdit';

/**
 * Mount a discriminated box whose variants differ in strategy (terminal or branch), then `width` one-field records,
 * and measure the write that opens the box after one warming write: the load start is the box, before every record.
 * @param width - Number of one-field records after the box
 * @returns Mounted root, the box as target, the opening value and the expected output
 */
export function mountOpeningBeforeListEdit(width: number): ReachedViewEdit {
  const properties: Record<string, AuthoredSchema> = {
    box: { type: 'object', properties: { kind: { type: 'string', enum: ['t', 'b'] }, x: { type: 'number', default: 1 } } },
  };
  const supplied: Record<string, unknown> = { box: { kind: 't' } };
  for (let index = 0; index < width; index++) {
    properties[`r${index}`] = { type: 'object', properties: { a: { type: 'number' } } };
    supplied[`r${index}`] = { a: index };
  }
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties,
      // The box's kind selects its strategy: terminal while 't', a branch once 'b'.
      allOf: [{ controls: { active: "./box/kind === 't'" }, properties: { box: { options: { terminal: true } } } }],
    },
    defaultValue: supplied,
    validationMode: ValidationMode.None,
  });
  // A warming write leaves a view without a load, so the opening is the only load start the measured edit sees.
  const warmed = root.find('/r0/a');
  if (!warmed) throw new Error('Missing warming record');
  warmed.setValue(-1);
  const value = { kind: 'b' };
  const expected = { ...supplied, r0: { a: -1 }, box: { kind: 'b', x: 1 } };
  return { root, path: ['box'], reached: [['box']], value, expected };
}
