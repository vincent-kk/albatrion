import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { mountPublicTree } from './fixtures/mountPublicTree';

it('fills descendants of a branch opened by a default', () => {
  const tree = mountPublicTree({
    type: 'array',
    default: [{}],
    items: {
      type: 'object',
      properties: {
        a: { type: 'boolean', default: true },
        branch: {
          type: 'object',
          controls: { active: '../a === true' },
          properties: { label: { type: 'string', default: 'next-round' } },
        },
      },
    },
  });
  expect(tree.root.outputValue).toEqual([
    { a: true, branch: { label: 'next-round' } },
  ]);
});

it('fills descendants of a gated item created by an array default', () => {
  const tree = mountPublicTree({
    type: 'array',
    default: [{}],
    items: {
      type: 'object',
      properties: {
        nested: {
          type: 'array',
          default: [{}],
          items: {
            type: 'object',
            controls: { active: 'true' },
            properties: { label: { type: 'string', default: 'filled' } },
          },
        },
      },
    },
  });
  expect(tree.root.outputValue).toEqual([{ nested: [{ label: 'filled' }] }]);
});

it('fills each member of a finite chain of gates', () => {
  const tree = mountPublicTree({
    type: 'array',
    default: [{}],
    items: {
      type: 'object',
      properties: {
        a: { type: 'boolean', default: true },
        b: {
          type: 'boolean',
          default: true,
          controls: { active: '../a === true' },
        },
        c: {
          type: 'boolean',
          default: true,
          controls: { active: '../b === true' },
        },
        d: {
          type: 'boolean',
          default: true,
          controls: { active: '../c === true' },
        },
      },
    },
  });
  expect(tree.root.outputValue).toEqual([
    { a: true, b: true, c: true, d: true },
  ]);
});

it('fills ungated item descendants after their array receives its default', () => {
  const tree = mountPublicTree({
    type: 'array',
    default: [{}],
    items: {
      type: 'object',
      properties: {
        value: { type: 'number', default: -1 },
        label: { type: 'string', default: 'item' },
        priority: {
          type: 'string',
          default: 'schema',
          controls: { default: 'control' },
        },
      },
    },
  });
  expect(tree.root.outputValue).toEqual([
    { value: -1, label: 'item', priority: 'control' },
  ]);
});

it('reports a budget error when a gate repeatedly demands another default', () => {
  expect(() =>
    mountPublicTree(
      {
        type: 'object',
        properties: {
          allow: { type: 'boolean' },
          rows: {
            type: 'array',
            default: [{}],
            items: { $ref: '#/$defs/Item' },
          },
        },
        $defs: {
          Item: {
            type: 'object',
            properties: {
              enabled: { type: 'boolean', default: true },
              next: {
                type: 'array',
                default: [{}],
                items: { $ref: '#/$defs/Item' },
                controls: { active: '../enabled === true' },
              },
              distant: {
                type: 'boolean',
                controls: { active: '#/allow === true' },
              },
            },
          },
        },
      },
      { allow: true },
    ),
  ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
});
