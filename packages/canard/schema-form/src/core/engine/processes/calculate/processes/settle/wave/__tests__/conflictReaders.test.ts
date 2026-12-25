import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
const when = (active: string, s: AuthoredSchema): AuthoredSchema => ({
  controls: { active },
  properties: { s },
});
const object = when('/on !== 1', { type: 'object', properties: { x: number } });
const list = when('/on !== 3', { type: 'array', items: number });

// Declarations without a common type show nothing at their address, so a condition reads nothing below it either. The
// Lean model gives these values.
it.each([
  ['the object first', [object, list]],
  ['the object last', [list, object]],
])(
  'shows a condition nothing below declarations in conflict, %s',
  (_, allOf) => {
    const form = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: {
          on: number,
          q: { ...number, controls: { active: '../s/x === 1' } },
        },
        allOf,
      } as AuthoredSchema,
      defaultValue: { on: 2, s: { x: 1 }, q: 9 },
    }) as FieldNode;
    expect(() => mountFieldNode(form)).toThrow('conflict');
    expect(form.outputValue).toEqual({ on: 2 });
    form.find('/on')!.setValue(3);
    expect(form.outputValue).toEqual({ on: 3, q: 9, s: { x: 1 } });
    expect(() => form.find('/on')!.setValue(2)).toThrow('conflict');
    expect(form.outputValue).toEqual({ on: 2 });
  },
);
