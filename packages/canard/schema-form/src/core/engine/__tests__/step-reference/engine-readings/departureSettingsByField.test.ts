import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it('keeps each item under a clearing array when the item opts out', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '../open', unsetOnInactive: true },
            items: { type: 'string', controls: { unsetOnInactive: false } },
          },
        },
      },
    },
    { open: true, list: ['first', 'mid', 'last'] },
  );
  root.find('/list/1')?.setValue(undefined);
  root.find('/open')?.setValue(false);
  root.find('/open')?.setValue(true);
  expect(root.outputValue).toEqual({
    open: true,
    list: ['first', null, 'last'],
  });
  expect(root.find('/list/1')?.source).toBeNull();
});

it('applies a descendant replacement inside a clearing object', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          box: {
            type: 'object',
            controls: { active: '../open', unsetOnInactive: true },
            properties: {
              replace: {
                type: 'string',
                controls: { unsetOnInactive: false, inactiveValue: 'retained' },
              },
              clear: { type: 'string' },
            },
          },
        },
      },
    },
    { open: true, box: { replace: 'before', clear: 'before' } },
  );
  root.find('/open')?.setValue(false);
  expect(root.inactiveValues).toEqual([
    { path: '/box/replace', value: 'retained' },
  ]);
  root.find('/open')?.setValue(true);
  expect(root.outputValue).toEqual({
    open: true,
    box: { replace: 'retained' },
  });
});
