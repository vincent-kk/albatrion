import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { SetValueOption } from '@/schema-form/core/surface';

it('installs a null source immediately when an empty string item is added without automatic writes', () => {
  const { root } = startSceneRun(
    {
      schema: { type: 'array', items: { type: 'string', default: 'D' } },
    },
    ['x'],
  );
  root.setValue(['x', undefined], SetValueOption.DisableAutomaticWrites);
  const empty = root.find('/1');
  expect(empty).not.toBeNull();
  expect(empty?.source).toBeNull();
  expect(empty?.value).toBeUndefined();
  expect(root.outputValue).toEqual(['x', null]);
});

it('installs a null source whenever a differently typed kept item is replaced', () => {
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
  expect(root.find('/list/0')?.source).toBeNull();
  expect(root.find('/list/0')?.value).toBeUndefined();
  expect(root.find('/list')?.outputValue).toEqual([null]);
  root.find('/open')?.setValue(false);
  root.find('/numeric')?.setValue(false);
  root.find('/open')?.setValue(true);
  expect(root.find('/list/0')?.source).toBeNull();
  expect(root.find('/list/0')?.value).toBeUndefined();
});
