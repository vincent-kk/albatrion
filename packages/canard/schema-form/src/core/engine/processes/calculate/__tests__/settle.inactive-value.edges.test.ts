import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import { WriteOption } from '../../../foundations/types/value';

it('lists a group once when the group and its field leave in one write', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      flag: { type: 'boolean' },
      open: { type: 'boolean', controls: { derived: '../flag' } },
      group: {
        type: 'object',
        controls: { active: '../open' },
        properties: {
          x: { type: 'string', controls: { active: '#/flag' } },
        },
      },
    },
  });
  root.setValue({ flag: true, open: true, group: { x: 'before' } });
  root.find('/flag')!.setValue(false);
  expect(root.find('/group')).toBeNull();
  expect(root.inactiveValues).toEqual([
    { path: '/group', value: { x: 'before' } },
  ]);
  root.find('/flag')!.setValue(true);
  expect(root.find('/group/x')!.value).toBe('before');
});

it('retains a wrong-kind result and reports its misfit on re-entry', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      value: { type: 'string', controls: { active: '../open' } },
    },
  });
  root.setValue({ open: true, value: 'before' });
  root.setValue({ value: { invalid: true } }, WriteOption.Merge);
  root.find('/open')!.setValue(false);
  expect(root.inactiveValues).toEqual([
    { path: '/value', value: { invalid: true } },
  ]);
  root.find('/open')!.setValue(true);
  expect(root.find('/value')!.value).toEqual(undefined);
  expect(root.find('/value')!.isMisfit).toBe(true);
});
