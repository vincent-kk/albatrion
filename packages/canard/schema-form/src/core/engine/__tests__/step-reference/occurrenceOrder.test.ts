import { expect, it } from 'vitest';

import { step } from './step';

it('sweeps a shallower holder before a deep holder at a lower array position', () => {
  const reference = { $ref: '#/$defs/node' };
  const schema = {
    type: 'object',
    properties: { kids: { type: 'array', items: reference } },
    $defs: {
      node: {
        type: 'object',
        properties: {
          tag: { type: 'string' },
          v: {
            type: 'string',
            controls: {
              derived:
                '../tag === "A" ? (../../../../kids/1/v ?? "A") : ../tag === "B" ? (../../../../kids/0/sub/v ?? "B") : undefined',
            },
          },
          sub: reference,
        },
      },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { kids: [{ tag: 'mid', sub: { tag: 'A' } }, { tag: 'B' }] },
  });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/kids/0/sub/v')?.output).toBe('B');
  expect(result.readings.get('/kids/1/v')?.output).toBe('B');
});

it.each([
  { childFirst: true, winner: '/tree/child/d', loser: '/tree/d' },
  { childFirst: false, winner: '/tree/d', loser: '/tree/child/d' },
])(
  'gives the first recursive default when child comes first = $childFirst',
  ({ childFirst, winner, loser }) => {
    const child = { $ref: '#/$defs/node' };
    const tag = { type: 'string' };
    const d = {
      type: 'string',
      default: 'v',
      controls: {
        active:
          '../tag === "outer" ? ../child/d === undefined : ../../d === undefined',
      },
    };
    const schema = {
      type: 'object',
      properties: { tree: child },
      $defs: {
        node: {
          type: 'object',
          properties: childFirst ? { child, tag, d } : { tag, d, child },
        },
      },
    };
    const result = step(schema, undefined, {
      kind: 'load',
      value: { tree: { tag: 'outer', child: { tag: 'inner' } } },
    });
    expect(result.error).toBeUndefined();
    expect(result.readings.get(winner)?.output).toBe('v');
    expect(result.readings.get(loser)?.output).toBeUndefined();
  },
);

it.each([
  {
    childFirst: true,
    winner: 'outer',
    paths: ['/tree/child/tag', '/tree/tag'],
  },
  {
    childFirst: false,
    winner: 'inner',
    paths: ['/tree/tag', '/tree/child/tag'],
  },
])(
  'fires tied recursive handlers in layout order when child comes first = $childFirst',
  ({ childFirst, winner, paths }) => {
    const child = { $ref: '#/$defs/node' };
    const tag = {
      type: 'string',
      controls: {
        injectTo: (value: unknown) => [
          ['/out', 'superseded'],
          ['/out', value],
        ],
      },
    };
    const schema = {
      type: 'object',
      properties: { out: { type: 'string' }, tree: child },
      $defs: {
        node: {
          type: 'object',
          properties: childFirst ? { child, tag } : { tag, child },
        },
      },
    };
    const result = step(schema, undefined, {
      kind: 'load',
      value: { tree: { tag: 'outer', child: { tag: 'inner' } } },
    });
    expect(result.error).toBeUndefined();
    expect(result.calls.map(({ path }) => path)).toEqual(paths);
    expect(result.readings.get('/out')?.output).toBe(winner);
  },
);
