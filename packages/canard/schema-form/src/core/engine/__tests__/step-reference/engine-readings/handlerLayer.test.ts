import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import type { FieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

it('refuses a public write issued inside a handler', () => {
  let target: FieldNode | null = null;
  const report = vi.fn();
  const injectTo = vi.fn((value: unknown, context: unknown) => {
    if (value !== 'start') return {};
    if (!target) throw new Error('Expected the handler write target');
    target.setValue('callback');
    expect(target.value).toBe('old');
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
  const { root } = makeFieldNodeTree(
    {
      type: 'object',
      properties: {
        source: { type: 'string', controls: { injectTo } },
        target: { type: 'string' },
      },
    },
    { errorReporter: { hasConsumer: () => true, report } },
  );
  root.setValue({ source: 'idle', target: 'old' });
  target = root.find('/target');
  root.find('/source')!.setValue('start');
  expect(injectTo).toHaveBeenCalled();
  expect(root.outputValue).toEqual({ source: 'start', target: 'old' });
  expect(report).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      level: 'warning',
      code: FormErrorCode.WriteInObserver,
      path: '/target',
    }),
  );
});
