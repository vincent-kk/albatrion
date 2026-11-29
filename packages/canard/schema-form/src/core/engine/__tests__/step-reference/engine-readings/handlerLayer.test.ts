import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import type { FieldNode } from '@/schema-form/core/surface';

it('runs a public write issued by a handler before the handler returns', () => {
  let root: FieldNode | undefined;
  const injectTo = vi.fn((value: unknown, context: unknown) => {
    if (value === 'start') {
      root?.find('/target')?.setValue('callback');
      expect(root?.find('/target')?.value).toBe('callback');
    }
    expect(context).toMatchObject({
      dataPath: '/source',
      schemaPath: '#/properties/source',
      jsonSchema: { type: 'string' },
      parentValue: { source: 'start' },
      parentJSONSchema: { type: 'object' },
      rootValue: { source: 'start' },
      rootJSONSchema: { type: 'object' },
      context: {},
    });
    return {};
  });
  root = makeFieldNodeTree({
    type: 'object',
    properties: {
      source: { type: 'string', controls: { injectTo } },
      target: { type: 'string' },
    },
  }).root;
  root.setValue({ source: 'start' });
  expect(injectTo).toHaveBeenCalled();
  expect(root.outputValue).toEqual({ source: 'start', target: 'callback' });
});
