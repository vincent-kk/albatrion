import { expect, it, vi } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

const number = { type: 'number' } as const;
/** A fragment by a function whose answer depends on nothing the form holds. */
const fragment = {
  controls: { active: '@.isOpen()' },
  properties: { inner: { ...number, default: 1 } },
};
const shown = { controls: { active: '/on === 1' } };

it.each([
  [
    'the field that hosts it',
    { box: { type: 'object', ...shown, allOf: [fragment] } },
  ],
  [
    'an object above its field',
    {
      outer: {
        type: 'object',
        ...shown,
        properties: { box: { type: 'object', allOf: [fragment] } },
      },
    },
  ],
  [
    'the condition around it',
    { box: { type: 'object', allOf: [{ ...shown, allOf: [fragment] }] } },
  ],
])(
  'asks a condition again when %s turns on again, and not for another input',
  (_, properties) => {
    const isOpen = vi.fn(() => true);
    const root = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: { on: number, other: number, ...properties },
      } as any,
      defaultValue: { on: 1 },
      context: { isOpen },
    }) as FieldNode;
    mountFieldNode(root);
    expect(isOpen).toHaveBeenCalledOnce();
    root.find('/other')!.setValue(1);
    expect(isOpen).toHaveBeenCalledOnce();
    root.find('/on')!.setValue(2);
    expect(isOpen).toHaveBeenCalledOnce();
    root.find('/on')!.setValue(1);
    expect(isOpen).toHaveBeenCalledTimes(2);
  },
);
