import { expect, it } from 'vitest';

import { blueprint } from '../../../blueprint/blueprint';

it('collects declarations at property, tuple, list and fragment rank paths', () => {
  const analysis = blueprint({
    anyOf: [{ properties: { alpha: { type: 'string' } } }],
    oneOf: [{ properties: { alpha: { type: 'string' } } }],
    else: { properties: { alpha: { type: 'string' } } },
    then: { properties: { alpha: { type: 'string' } } },
    if: { required: ['alpha'] },
    allOf: [{ properties: { alpha: { type: 'string' } } }],
    properties: {
      alpha: { type: 'string' },
      tuple: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
      },
      list: { type: 'array', items: { type: 'string' } },
    },
    type: 'object',
  });
  expect(analysis.root.declarations.map(({ order }) => order)).toEqual([
    [],
    [1, 0],
    [2, 0],
    [2, 1],
    [3, 0],
    [4, 0],
  ]);
  expect(
    analysis.nodes
      .filter(({ path }) =>
        ['/alpha', '/tuple/0', '/tuple/1', '/list/*'].includes(path),
      )
      .map(({ path, declarations }) => [
        path,
        declarations.map(({ order }) => order),
      ]),
  ).toEqual([
    [
      '/alpha',
      [
        [0, 0],
        [1, 0, 0, 0],
        [2, 0, 0, 0],
        [2, 1, 0, 0],
        [3, 0, 0, 0],
        [4, 0, 0, 0],
      ],
    ],
    ['/tuple/0', [[0, 1, 0, 0]]],
    ['/tuple/1', [[0, 1, 0, 1]]],
    ['/list/*', [[0, 2, 0, 0]]],
  ]);
});

it('collects same-rank reference overlays before the reference holder’s fragments', () => {
  const { root } = blueprint({
    $defs: { text: { type: 'string', allOf: [{ minLength: 1 }] } },
    $ref: '#/$defs/text',
    allOf: [{ maxLength: 5 }],
    default: 'text',
  });
  expect(
    root.declarations.map(({ schemaPath, order }) => [schemaPath, order]),
  ).toEqual([
    ['#', []],
    ['#/$defs/text', []],
    ['#/$defs/text/allOf/0', [1, 0]],
    ['#/allOf/0', [1, 0]],
  ]);
});
