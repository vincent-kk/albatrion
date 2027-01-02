import { expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import { SchemaFormError } from '@/schema-form/errors';

import { openAnswerForm } from '../fixtures/openAnswerForm';

const formula = {
  type: 'number',
  controls: { derived: 'JSON.parse(/source).x' },
};

it.each([
  {
    name: 'plain',
    properties: { z: formula, a: formula },
    allOf: undefined,
    order: ['#/properties/z', '#/properties/a'],
  },
  {
    name: 'fixed and selected',
    properties: { z: formula },
    allOf: [{ properties: { a: formula } }],
    order: ['#/properties/z', '#/allOf/0/properties/a'],
  },
  {
    name: 'two selected in reverse field order',
    properties: {},
    allOf: [
      { properties: { z: formula, a: formula } },
      { properties: { z: formula } },
    ],
    order: ['#/allOf/0/properties/a', '#/allOf/1/properties/z'],
  },
])(
  'reports and clears $name failures in declaration order',
  ({ name, properties, allOf, order }) => {
    const failures = order.map((path) => path + '/controls/derived');
    for (const active of [undefined, true, '../source !== undefined']) {
      const root = openAnswerForm({
        name,
        schema: {
          type: 'object',
          properties: {
            source: { type: 'string' },
            idle: {
              type: 'number',
              ...(active !== undefined && { controls: { active } }),
            },
            ...properties,
          },
          ...(allOf && { allOf }),
        },
        initial: { source: '{' },
        steps: [],
        reads: [],
      });
      if (typeof root === 'string') throw new Error(root);
      expect(failingExpressions(() => mountFieldNode(root as any))).toEqual(
        failures,
      );
      const write = (source: string) =>
        failingExpressions(() => root.find('/source')!.setValue(source));
      expect(write('!')).toEqual(failures);
      expect(write('{"x":3}')).toEqual([]);
      expect(root.find('/a')!.value).toBe(3);
      expect(write('{')).toEqual(failures);
    }
  },
);

/** Return every throwing expression's declaration in delivery order. */
function failingExpressions(run: () => void) {
  try {
    run();
  } catch (error) {
    if (!(error instanceof SchemaFormError)) throw error;
    const errors = (error.details.errors as SchemaFormError[]) ?? [error];
    return errors.map(({ details }) => details.schemaPath);
  }
  return [];
}

/** Load the form and make every expression of `/source` throw. A flag that throws at the load itself does not stop the form. */
function failAfterLoad(root: Exclude<ReturnType<typeof openAnswerForm>, string>) {
  mountFieldNode(root as any);
  return failingExpressions(() => root.find('/source')!.setValue('{'));
}

it('orders failures of the same declaration alike with no condition, a literal or an unrelated predicate', () => {
  const reports = [undefined, true, '../source !== undefined'].map((active) => {
    const expression = 'JSON.parse(/source).x';
    const root = openAnswerForm({
      name: 'same declaration',
      schema: {
        type: 'object',
        properties: {
          source: { type: 'string' },
          idle: {
            type: 'number',
            ...(active !== undefined && { controls: { active } }),
          },
          a: {
            type: 'number',
            controls: {
              derived: expression,
              visible: expression,
              readOnly: expression,
              disabled: expression,
            },
          },
        },
      },
      initial: { source: '{"x":3}' },
      steps: [],
      reads: [],
    });
    if (typeof root === 'string') throw new Error(root);
    return failAfterLoad(root);
  });
  expect(reports[0]).toHaveLength(4);
  expect(reports[1]).toEqual(reports[0]);
  expect(reports[2]).toEqual(reports[0]);
});

it.each(['visible', 'readOnly', 'disabled'])(
  'orders the failing %s of a fragment after the formula it follows',
  (flag) => {
    const number = { type: 'number' };
    const root = openAnswerForm({
      name: flag,
      schema: {
        type: 'object',
        properties: { source: { type: 'string' }, x: number, y: number },
        allOf: [
          {
            properties: {
              y: formula,
              x: { controls: { [flag]: 'JSON.parse(/source).x' } },
            },
          },
        ],
      },
      initial: { source: '{"x":3}' },
      steps: [],
      reads: [],
    });
    if (typeof root === 'string') throw new Error(root);
    expect(failAfterLoad(root)).toEqual([
      '#/allOf/0/properties/y/controls/derived',
      '#/allOf/0/properties/x/controls/' + flag,
    ]);
  },
);

it('clears an earlier selected failure when the same expression succeeds in a later wave', () => {
  const root = openAnswerForm({
    name: 'later wave',
    schema: {
      type: 'object',
      properties: {
        n: { type: 'number' },
        source: { type: 'number', controls: { derived: '/n + 1' } },
      },
      allOf: [
        {
          properties: {
            x: {
              type: 'number',
              controls: {
                derived:
                  '/source === undefined ? JSON.parse("bad") : /source + 1',
              },
            },
          },
        },
      ],
    },
    initial: { n: 1 },
    steps: [],
    reads: [],
  });
  if (typeof root === 'string') throw new Error(root);
  expect(failingExpressions(() => mountFieldNode(root as any))).toEqual([]);
  expect(root.find('/x')!.value).toBe(3);
});
