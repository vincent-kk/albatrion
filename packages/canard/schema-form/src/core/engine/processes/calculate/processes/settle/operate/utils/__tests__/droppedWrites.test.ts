import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

const box = { type: 'object', properties: { x: { type: 'string' } } } as const;

describe('a write that equals what a container shows', () => {
  it('clears an accepted null, which is no absence', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          on: {
            type: 'number',
            controls: {
              inject: (value: unknown) =>
                value === 2 ? { '/a': undefined } : undefined,
            },
          },
          a: { ...box, type: ['object', 'null'] },
        },
      },
      defaultValue: { a: null },
    });
    expect(root.outputValue).toEqual({ a: null });
    root.find('/on')!.setValue(2);
    expect(root.outputValue).toEqual({ on: 2 });
    expect(root.find('/a')!.source).toBeUndefined();
  });

  it('finds no child to clear below an object that is no record', () => {
    const date = new Date(0);
    const root = nodeFromJSONSchema({
      jsonSchema: { type: 'object', properties: { b: box } },
      defaultValue: { b: date },
    });
    expect(root.find('/b/x')).toBeNull();
    expect(root.find('/b')!.source).toEqual(date);
    expect(root.outputValue).toEqual({ b: date });
  });
});
