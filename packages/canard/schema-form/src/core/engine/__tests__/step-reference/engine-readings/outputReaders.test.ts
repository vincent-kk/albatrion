import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it('reads a trimmed null differently in a condition and a formula', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: {
          type: 'string',
          nullable: true,
          options: { omitEmpty: false },
        },
        options: { omitTrailingEmpty: true },
      },
      gate: { type: 'string', controls: { active: '../list/1 === null' } },
      formula: {
        type: 'string',
        controls: { derived: '../list/1 === undefined ? "absent" : "present"' },
      },
    },
  });
  root.setValue({ list: ['first', null], gate: 'present' });
  expect(root.outputValue).toEqual({
    list: ['first'],
    gate: 'present',
    formula: 'absent',
  });
});

it('reads an empty object position differently in a condition and a formula', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      list: {
        type: 'array',
        items: { type: 'object', properties: { name: { type: 'string' } } },
      },
      gate: { type: 'string', controls: { active: '../list/0 === undefined' } },
      formula: {
        type: 'string',
        controls: { derived: '../list/0 === undefined ? "absent" : "present"' },
      },
    },
  });
  root.setValue({ list: [{}], gate: 'absent' });
  expect(root.outputValue).toEqual({
    list: [{}],
    gate: 'absent',
    formula: 'present',
  });
});
