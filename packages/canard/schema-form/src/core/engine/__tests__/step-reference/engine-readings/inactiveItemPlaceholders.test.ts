import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it.each([
  { first: 'object', last: 'object', placeholder: {} },
  { first: 'array', last: 'array', placeholder: [] },
  { first: 'object', last: 'array', placeholder: {} },
] as const)(
  'uses the $first candidate for an inactive item after the $last candidate was live',
  ({ first, last, placeholder }) => {
    const object = {
      controls: { active: '#/kind === "object"' },
      items: { type: 'object', properties: { x: { type: 'number' } } },
    } as const;
    const array = {
      controls: { active: '#/kind === "array"' },
      items: { type: 'array', items: { type: 'number' } },
    } as const;
    const { root } = startSceneRun(
      {
        schema: {
          type: 'object',
          properties: {
            kind: { type: 'string' },
            v: {
              type: 'array',
              allOf: first === 'object' ? [object, array] : [array, object],
            },
          },
        },
      },
      { kind: first, v: [first === 'object' ? { x: 5 } : [7]] },
    );
    root.find('/kind')?.setValue(last);
    expect(root.find('/v/0')?.type).toBe(last);
    root.find('/kind')?.setValue('neither');
    expect(root.find('/v/0')).toBeNull();
    expect(root.outputValue).toEqual({ kind: 'neither', v: [placeholder] });
  },
);
