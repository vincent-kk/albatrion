import { it } from 'vitest';

import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

it('evaluates defaults, an outer dependency and child admission as the object appears', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        seed: { type: 'number' },
        u: {
          type: ['object', 'string'],
          properties: {
            fill: { type: 'string', default: 'default' },
            derived: {
              type: 'number',
              controls: { derived: '../../seed * 2' },
            },
            gated: { type: 'string', controls: { active: '../../open' } },
          },
        },
      },
    },
    [
      { kind: 'load', value: { u: 'scalar', open: false, seed: 3 } },
      { path: '/u', value: { gated: 'hidden' } },
      { path: '/seed', value: 4 },
      { path: '/open', value: true },
      { kind: 'reset', path: '' },
    ],
  );
});

it('applies a named child departure setting while an array replaces the object shape', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        u: {
          type: ['object', 'array'],
          properties: {
            kept: { type: 'string' },
            cleared: { type: 'string', controls: { unsetOnInactive: true } },
            replaced: {
              type: 'string',
              controls: { inactiveValue: 'replacement' },
            },
          },
          items: { type: 'number' },
        },
      },
    },
    [
      {
        kind: 'load',
        value: { u: { kept: 'x', cleared: 'x', replaced: 'x' } },
      },
      { path: '/u', value: [1, 2] },
      { path: '/u', value: {} },
    ],
  );
});

it.each([true, false])(
  'honors omitEmpty=%s when a scalar becomes an empty object',
  (omitEmpty) => {
    compareBranchUnionSequence(
      {
        type: 'object',
        properties: {
          u: {
            type: ['object', 'string'],
            properties: { a: { type: 'string' } },
            options: { omitEmpty },
          },
        },
      },
      [
        { kind: 'load', value: { u: 'scalar' } },
        { path: '/u', value: {} },
      ],
    );
  },
);

it('routes a handler write to a declared child under a scalar host', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        u: {
          type: ['object', 'string'],
          properties: { a: { type: 'string' } },
        },
        trigger: {
          type: 'boolean',
          controls: {
            injectTo: (value: unknown) =>
              value ? { '/u/a': 'injected' } : undefined,
          },
        },
      },
    },
    [
      { kind: 'load', value: { u: 'scalar', trigger: false } },
      { path: '/trigger', value: true },
    ],
  );
});

it('reapplies child defaults, derived values and admission after a kind switch', () => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        seed: { type: 'number' },
        u: {
          type: ['object', 'array'],
          items: { type: 'number' },
          properties: {
            fill: { type: 'string', default: 'default' },
            derived: { type: 'number', controls: { derived: '../../seed * 2' } },
            gated: { type: 'string', controls: { active: '../../open' } },
          },
        },
      },
    },
    [
      { kind: 'load', value: { open: true, seed: 2, u: { gated: 'kept' } } },
      { path: '/u', value: [1] },
      { path: '/open', value: false },
      { path: '/seed', value: 3 },
      { path: '/u', value: {} },
      { path: '/open', value: true },
    ],
  );
});
