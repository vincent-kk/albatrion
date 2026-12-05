import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it('restores a value shared with a sibling after a nested field exits', () => {
  const tree = mountPublicTree(
    {
      type: 'object',
      properties: {
        a: { type: 'boolean' },
        b: { type: 'boolean' },
        inner: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './a' },
          properties: {
            v: {
              type: 'object',
              properties: {
                '0': {
                  type: 'object',
                  properties: {
                    '0': { type: 'number', controls: { active: '#/inner' } },
                  },
                },
              },
            },
          },
        },
        {
          controls: { active: './b' },
          properties: {
            v: {
              type: 'object',
              properties: {
                '0': {
                  type: 'object',
                  properties: { '0': { type: 'number' } },
                },
              },
            },
          },
        },
      ],
    },
    { a: false, b: true, inner: true, v: { '0': { '0': 5 } } },
  );
  tree.at('/b').setValue(false);
  tree.at('/a').setValue(true);
  tree.at('/inner').setValue(false);
  expect(tree.root.outputValue).toEqual({ a: true, b: false, inner: false });

  tree.at('/a').setValue(false);
  tree.at('/b').setValue(true);
  expect(tree.root.outputValue).toEqual({
    a: false,
    b: true,
    inner: false,
    v: { '0': { '0': 5 } },
  });
});
