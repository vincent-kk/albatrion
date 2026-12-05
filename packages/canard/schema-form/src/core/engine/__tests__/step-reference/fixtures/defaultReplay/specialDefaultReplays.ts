import { JSON_VALUE_TYPES } from '../jsonValueTypes';
import type { ReplayScene } from './types';

/** A default closes a gate which had a live, still-unfilled child in the first Solve. */
export const withdrawingGateReplay: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      trigger: { type: 'boolean', default: true },
      body: {
        type: 'object',
        controls: { active: '../trigger !== true' },
        properties: { child: { type: 'string', default: 'ghost' } },
      },
    },
  },
  value: {},
};

/** Preserve caller-declared list extents at two recursive occurrences during fill. */
export const protectedExtentReplay: ReplayScene = {
  schema: {
    $ref: '#/$defs/branch',
    $defs: {
      branch: {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            items: { type: 'number' },
            default: [8, 9, 10],
          },
          children: {
            type: 'array',
            items: { $ref: '#/$defs/branch' },
            options: { omitEmpty: false },
          },
        },
      },
    },
  },
  value: {
    list: ['2', 'bad'],
    children: [{ list: ['2', 'bad'], children: [] }],
  },
};

/** Fill go after a successful Solve, then oscillate between two accepted types. */
export const failedSolveReplay: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      go: { type: 'boolean', default: true },
      p: { type: ['string', 'number'] },
      copy: { type: JSON_VALUE_TYPES, controls: { derived: '../p' } },
    },
    allOf: [
      {
        controls: { active: './go === true && ./copy === 42' },
        properties: { p: { type: 'string' } },
      },
      {
        controls: { active: './go !== true || ./copy !== 42' },
        properties: { p: { type: 'number' } },
      },
    ],
  },
  value: { p: '42' },
};

/** A successful fill followed by a default refused for cyclic caller data. */
export function createRefusedDefaultReplay(): ReplayScene {
  const cycle: { child?: object } = {};
  cycle.child = cycle;
  return {
    schema: {
      type: 'object',
      properties: {
        trigger: { type: 'number', default: 1 },
        cycle: { type: 'object', default: cycle },
      },
    },
    value: {},
  };
}
