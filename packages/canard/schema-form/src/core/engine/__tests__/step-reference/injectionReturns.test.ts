import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { step } from './step';

it.each([
  { returned: null, name: 'null' },
  { returned: undefined, name: 'undefined' },
  { returned: {}, name: 'an empty object' },
  { returned: { '/target': undefined }, name: 'an undefined entry value' },
])(
  'fires without writing or reporting when a handler returns $name',
  ({ returned }) => {
    const schema = {
      type: 'object',
      properties: {
        source: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: () => returned },
        },
        target: { type: JSON_VALUE_TYPES },
      },
    };
    const loaded = step(schema, undefined, {
      kind: 'load',
      value: { source: 'before', target: 'kept' },
    });
    const result = step(schema, loaded.state, {
      path: '/source',
      value: 'after',
    });

    expect(loaded.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/source', 'before'],
    ]);
    expect(result.calls.map(({ path, value }) => [path, value])).toEqual([
      ['/source', 'after'],
    ]);
    expect(result.readings.get('')?.output).toEqual({
      source: 'after',
      target: 'kept',
    });
    for (const run of [loaded, result]) {
      expect(run.error).toBeUndefined();
      expect(run.failures).toBeUndefined();
      expect(run.warnings).toBeUndefined();
    }
  },
);

it('charges every firing of a handler that returns null', () => {
  const schema = {
    type: 'object',
    properties: {
      source: { type: JSON_VALUE_TYPES, controls: { injectTo: () => null } },
      driver: {
        type: JSON_VALUE_TYPES,
        controls: {
          derived: '../source',
          injectTo: (value: unknown) =>
            typeof value === 'number' && value > 0
              ? { '/source': value + 1 }
              : undefined,
        },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { source: 0 },
  });
  const result = step(schema, loaded.state, { path: '/source', value: 1 });

  expect(result.error?.kind).toBe('inject');
  expect(result.error?.members.map(({ path }) => path)).toEqual([
    '/source',
    '/driver',
  ]);
  expect(result.calls.filter(({ path }) => path === '/source')).toHaveLength(
    64,
  );
  expect(result.calls.filter(({ path }) => path === '/driver')).toHaveLength(
    64,
  );
  expect(result.failures).toBeUndefined();
});
