import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import { mountFieldNode, setContext } from '@/schema-form/core/surface';

it.each([false, true])(
  'reads the numbers unions show and not their stored text (second target=%s)',
  (secondTarget) => {
    const schema = {
      type: 'object',
      properties: {
        p: { type: ['string', 'number'] },
        q: { type: ['string', 'number'] },
        flag: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: '@.permit((./p), (./q))' },
          properties: {
            p: { type: 'number' },
            ...(secondTarget && { q: { type: 'number' } }),
            flag: { options: { omitEmpty: false } },
          },
        },
      ],
    };
    const report = vi.fn();
    const { root } = makeFieldNodeTree(schema, {
      errorReporter: { hasConsumer: () => true, report },
    });
    setContext(root, { permit: () => true });
    mountFieldNode(root, { p: '2', q: '3', flag: 'visible' });
    const output = { p: 2, q: secondTarget ? 3 : '3', flag: 'visible' };
    expect(root.outputValue).toEqual(output);

    const permit = vi.fn((p: unknown, q: unknown) => {
      if (typeof p === 'string' || (secondTarget && typeof q === 'string'))
        throw new Error('text input');
      return true;
    });
    setContext(root, { permit });
    expect(permit).toHaveBeenCalledWith(2, output.q);
    expect(root.outputValue).toEqual(output);
    expect(report).not.toHaveBeenCalled();
  },
);
