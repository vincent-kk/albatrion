import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it('leaves an empty string item without a default vacant when it is added', () => {
  const { root } = startSceneRun(
    {
      schema: { type: 'array', items: { type: 'string' } },
    },
    ['x'],
  );
  root.setValue(['x', undefined]);
  const empty = root.find('/1');
  expect(empty).not.toBeNull();
  expect(empty?.source).toBeUndefined();
  expect(empty?.value).toBeUndefined();
  expect(root.outputValue).toEqual(['x', undefined]);
});

it('leaves the position vacant whenever a differently typed kept item is replaced', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          numeric: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '../open' },
            allOf: [
              {
                controls: { active: '!../numeric' },
                items: { type: 'string' },
              },
              { controls: { active: '../numeric' }, items: { type: 'number' } },
            ],
          },
        },
      },
    },
    { open: true, numeric: false, list: ['A'] },
  );
  expect(root.find('/list/0')?.source).toBe('A');
  root.find('/open')?.setValue(false);
  root.find('/numeric')?.setValue(true);
  root.find('/open')?.setValue(true);
  expect(root.find('/list/0')).not.toBeNull();
  expect(root.find('/list/0')?.source).toBeUndefined();
  expect(root.find('/list/0')?.value).toBeUndefined();
  expect(root.find('/list')?.outputValue).toEqual([undefined]);
  root.find('/open')?.setValue(false);
  root.find('/numeric')?.setValue(false);
  root.find('/open')?.setValue(true);
  expect(root.find('/list/0')).not.toBeNull();
  expect(root.find('/list/0')?.source).toBeUndefined();
  expect(root.find('/list/0')?.value).toBeUndefined();
});
