import { expect, it } from 'vitest';

import { loadFieldNodeAtMount } from '../../../settle/loadFieldNodeAtMount/loadFieldNodeAtMount';
import { WriteOption } from '../../../types/value';
import { createTestTree } from '../../fixtures/createTestTree';
import { defaultPlacements } from '../defaultPlacements';

it.each([
  ['node', 'fields', 'node'],
  ['node', 'fragment', 'node'],
  ['fields', 'fragment', 'fields'],
] as const)(
  'chooses between %s and %s defaults by layer rank',
  (first, second, value) => {
    const { root } = createTestTree(defaultPlacements(first, second));
    loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ value });
  },
);

it('rejects injectTo in the parent’s fields and fragment control groups', () => {
  const properties = { source: { type: 'string' }, target: { type: 'string' } };
  const injectTo = () => ({ '../target': 'addressed' });
  const forms = [
    {
      properties,
      controls: {
        fields: [{ targets: ['source'], controls: { injectTo } }],
      },
    },
    {
      properties,
      allOf: [
        { controls: { injectTo }, properties: { source: { type: 'string' } } },
      ],
    },
  ];
  for (const schema of forms)
    expect(() => createTestTree({ type: 'object', ...schema })).toThrow(
      /injectTo/,
    );
});

it('allows injections on field schemas declared inside a fragment', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      source: {
        type: 'string',
        controls: { injectTo: () => ({ '../target': 'node' }) },
      },
      target: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: 'true' },
        properties: {
          source: {
            controls: {
              injectTo: () => ({ '../target': 'fragment property' }),
            },
          },
        },
      },
    ],
  });
  loadFieldNodeAtMount(root, { source: 'input' }, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual({
    source: 'input',
    target: 'fragment property',
  });
});
