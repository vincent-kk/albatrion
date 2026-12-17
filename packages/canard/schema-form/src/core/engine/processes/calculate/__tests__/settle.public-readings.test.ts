import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

it('writes an escaped property without changing its sibling', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { 'a/b': { type: 'number' }, b: { type: 'number' } },
      },
      defaultValue: { 'a/b': 1, b: 2 },
    });
    root.find('/a~1b')?.setValue(3);
    expect(root.value).toEqual({ 'a/b': 3, b: 2 });
});

it('keeps the scalar value when output omits it', () => {
    const node = nodeFromJSONSchema({
      jsonSchema: { type: 'string', options: { omitEmpty: true } },
      defaultValue: '',
    });
    expect(node.value).toBe('');
    expect(node.outputValue).toBeUndefined();
});

it('publishes the replaced whole-object output', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { score: { type: 'number' } } },
    defaultValue: { score: 4, extra: 'before' },
  });

  root.setValue({ score: 6, extra: 'after' });
  expect(root.outputValue).toEqual({ score: 6, extra: 'after' });
});
