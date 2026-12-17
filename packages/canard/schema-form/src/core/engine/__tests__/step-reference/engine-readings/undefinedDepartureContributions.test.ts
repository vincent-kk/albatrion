import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it.each([
  { control: 'authored undefined', setting: undefined },
  { control: 'a resolver returning undefined', setting: () => undefined },
])('shadows an earlier departure value with $control', ({ setting }) => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        controls: {
          fields: [
            { targets: ['value'], controls: { inactiveValue: 'fields' } },
          ],
        },
        properties: {
          open: { type: 'boolean' },
          value: {
            type: 'string',
            controls: { active: '../open', inactiveValue: setting },
          },
        },
      },
    },
    { open: true, value: 'before' },
  );
  root.find('/open')?.setValue(false);
  expect(root.inactiveValues).toEqual([{ path: '/value', value: 'before' }]);
});
