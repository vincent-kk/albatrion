import { expect, it } from 'vitest';

import { step } from './step';
import type { Schema } from './types';

it('keeps a failed self-typing gate when a different target succeeds', () => {
  const schema: Schema = {
    properties: {
      p: { type: ['string', 'number'] },
      flag: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: '@.permit(./p)' },
        properties: {
          p: { type: 'number' },
          flag: { options: { omitEmpty: false } },
        },
      },
    ],
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { p: '2', flag: 'visible' },
    context: { permit: () => true },
  });
  const changed = step(schema, loaded.state, {
    kind: 'context',
    value: {
      permit(value: unknown) {
        if (typeof value === 'string') throw new Error('raw text');
        return value === 2;
      },
    },
  });
  expect(changed.readings.get('/p')?.output).toBe('2');
  expect(changed.failures).toEqual([
    expect.objectContaining({
      path: '',
      schemaPath: '#/allOf/0/controls/active',
      cause: new Error('raw text'),
    }),
  ]);
  const recovered = step(schema, changed.state, {
    kind: 'context',
    value: { permit: () => true },
  });
  expect(recovered.failures).toBeUndefined();
});

it('reports one authored fragment condition when it throws for two targets', () => {
  const result = step(
    {
      allOf: [
        {
          controls: { active: '@.boom()' },
          properties: { p: { default: 'x' }, q: { default: 'y' } },
        },
      ],
    },
    undefined,
    {
      kind: 'load',
      value: {},
      context: {
        boom() {
          throw new Error('fragment failed');
        },
      },
    },
  );
  expect(result.readings.get('')?.output).toEqual({});
  expect(result.failures).toEqual([
    expect.objectContaining({
      kind: 'gate',
      path: '',
      schemaPath: '#/allOf/0/controls/active',
      cause: new Error('fragment failed'),
    }),
  ]);
});

it('points a nested conjunction failure to the clause that threw', () => {
  const schema: Schema = {
    properties: { enabled: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './enabled' },
        allOf: [
          {
            controls: { active: '@.check()' },
            properties: { branch: { type: 'string' } },
          },
        ],
      },
    ],
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { enabled: true, branch: 'held' },
    context: {
      check() {
        throw new Error('inner clause');
      },
    },
  });
  expect(result.readings.get('/branch')?.isLive).toBe(false);
  expect(result.failures).toEqual([
    expect.objectContaining({
      kind: 'gate',
      schemaPath: '#/allOf/0/allOf/0/controls/active',
      cause: new Error('inner clause'),
    }),
  ]);
});

it('reports a child-directed formula at its authored control location', () => {
  const result = step(
    {
      properties: { child: { type: 'string' } },
      controls: {
        fields: [{ targets: ['child'], controls: { derived: '@.compute()' } }],
      },
    },
    undefined,
    {
      kind: 'load',
      value: {},
      context: {
        compute() {
          throw new Error('group formula');
        },
      },
    },
  );
  expect(result.failures).toEqual([
    expect.objectContaining({
      kind: 'derived',
      path: '/child',
      schemaPath: '#/controls/fields/0/controls/derived',
      cause: new Error('group formula'),
    }),
  ]);
});
