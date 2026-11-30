import { afterEach, expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import { engineModes } from '../../__tests__/fixtures/engineModes';

const previousMode = engineModes.gateSelection;
afterEach(() => {
  engineModes.setMode('gateSelection', previousMode);
  vi.restoreAllMocks();
});

it('keeps gated overlays dynamic and computes a dirty static child before later gates', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      flag: { type: 'boolean' },
      source: { type: 'number', controls: { derived: '../flag ? 2 : 0' } },
      shared: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: './source === 2' },
        properties: {
          shared: { minLength: 4 },
          entered: { type: 'number', default: 7 },
        },
      },
    ],
  });
  root.setValue({ flag: false, shared: 'text' });
  const shared = root.find('/shared')!;
  const instance = root.find('/source')!;
  expect(root.find('/entered')).toBeNull();
  root.find('/flag')!.setValue(true);
  expect(root.find('/source')).toBe(instance);
  expect(instance.value).toBe(2);
  expect(root.find('/shared')).toBe(shared);
  expect(shared.jsonSchema).toMatchObject({ minLength: 4 });
  expect(root.find('/entered')!.value).toBe(7);
  root.find('/flag')!.setValue(false);
  expect(instance.value).toBe(0);
  expect(root.find('/entered')).toBeNull();
  expect(shared.jsonSchema).not.toHaveProperty('minLength');
});
