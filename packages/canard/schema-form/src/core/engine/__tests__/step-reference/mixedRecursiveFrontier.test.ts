import { expect, it } from 'vitest';

import { step } from './step';

it.each([
  { width: 1, offenders: 1 },
  { width: 513, offenders: 514 },
])(
  'refuses one whole recursive layer with $width requested items',
  ({ width, offenders }) => {
    const reference = { $ref: '#/$defs/n' };
    const schema = {
      type: 'object',
      properties: { on: { type: 'boolean' }, tree: reference },
      $defs: {
        n: {
          type: 'object',
          properties: {
            level: {
              type: 'number',
              controls: {
                derived: '../../level >= 1 ? ../../level + 1 : undefined',
              },
            },
            next: {
              ...reference,
              controls: { active: '/on && ../level >= 1' },
            },
            kids: {
              type: 'array',
              controls: {
                derived: '/on && ../level === 66 ? @.wide : undefined',
              },
              items: reference,
            },
          },
        },
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { on: false, tree: { kids: [{ level: 1 }] } },
      context: { wide: Array.from({ length: width }, () => ({})) },
    });
    const admitted: string[] = [];
    const result = step(
      schema,
      loaded.state,
      { path: '/on', value: true },
      {},
      0,
      (event) => {
        if (event.kind === 'materialize') admitted.push(...event.paths);
      },
    );
    const boundary = '/tree/kids/0' + '/next'.repeat(65);
    expect(result.error?.kind).toBe('materialize');
    const refused = result.error?.members.map(({ path }) => path);
    expect(refused).toHaveLength(offenders);
    expect(refused).toEqual([
      ...Array.from(
        { length: offenders - 1 },
        (_, index) => boundary + '/kids/' + index,
      ),
      boundary + '/next',
    ]);
    expect(admitted).toHaveLength(64);
    expect(admitted).not.toContain(boundary + '/next');
    expect(admitted.some((path) => path.startsWith(boundary + '/kids/'))).toBe(
      false,
    );
  },
);

it('checks loop exhaustion before following any exhausted array proposal', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'object',
        properties: {
          deep: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '[...(../deep ?? []), 0]' },
          },
        },
      },
      shallow: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '[...(../shallow ?? []), 0]' },
      },
    },
  };
  const result = step(schema, undefined, { kind: 'load', value: {} });
  expect(result.error?.kind).toBe('solve');
  expect(result.error?.members.map(({ path }) => path)).toEqual([
    '/x/deep',
    '/shallow',
  ]);
});

it('names the supplying formula of the first exhausted array in layout preorder', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'object',
        properties: {
          deep: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '@.deep()' },
          },
        },
      },
      shallow: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '@.shallow()' },
      },
    },
  };
  let deep = 0;
  let shallow = 0;
  const result = step(schema, undefined, {
    kind: 'load',
    value: {},
    context: {
      deep: () => Array.from({ length: ++deep }, () => 0),
      shallow: () => Array.from({ length: ++shallow }, () => 0),
    },
  });
  expect(result.error?.kind).toBe('solve');
  expect(result.error?.members.map(({ path }) => path)).toEqual(['/x/deep']);
});
