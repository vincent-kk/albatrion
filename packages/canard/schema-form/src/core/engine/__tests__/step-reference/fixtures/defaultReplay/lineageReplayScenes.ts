import type { ReplayScene } from './types';

/** A selected recursive record keeps authored charge origins during a write elsewhere. */
const recursiveRecords: ReplayScene = {
  schema: {
    type: 'object',
    $defs: {
      branch: {
        type: 'object',
        properties: {
          enable: { type: 'boolean' },
          value: { type: 'number' },
          next: { $ref: '#/$defs/branch', controls: { active: '../enable === true' } },
        },
      },
    },
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            spare: { type: 'number' },
            branch: { $ref: '#/$defs/branch' },
          },
        },
      },
    },
  },
  value: { rows: Array.from({ length: 8 }, (_, index) => ({
    spare: index, branch: { enable: true, value: index, next: { value: index } },
  })) },
  operations: [
    { kind: 'write', path: '/rows/4/spare', value: 999 },
    { kind: 'write', path: '/rows/1/branch/next/enable', value: true },
    { kind: 'write', path: '/rows/7/spare', value: 998 },
  ],
};

/** The installed calculation supplies both a terminal value and an authored branch. */
const formulaRecords: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            spare: { type: 'number' },
            input: { type: 'number' },
            result: {
              type: 'object',
              controls: { derived: '({ value: ../input })' },
              properties: { value: { type: 'number' } },
            },
          },
        },
      },
    },
  },
  value: { rows: Array.from({ length: 8 }, (_, index) => ({ spare: index, input: index })) },
  operations: [
    { kind: 'write', path: '/rows/4/spare', value: 999 },
    { kind: 'write', path: '/rows/7/spare', value: 998 },
    { kind: 'write', path: '/rows/1/input', value: 11 },
  ],
};

/** Retrying a refused request uses this Solve's ledger and keeps its authored origin. */
const refusedRecursiveRequest: ReplayScene = {
  schema: {
    type: 'object',
    $defs: {
      branch: {
        type: 'object',
        properties: {
          next: { $ref: '#/$defs/branch', controls: { active: '@.grow === true' } },
        },
      },
    },
    properties: {
      spare: { type: 'number' },
      branch: { $ref: '#/$defs/branch' },
    },
  },
  value: { spare: 0, branch: {} },
  context: { grow: false },
  recordOperationErrors: true,
  operations: [
    { kind: 'context', value: { grow: true } },
    { kind: 'write', path: '/spare', value: 1 },
    { kind: 'context', value: { grow: false } },
    { kind: 'write', path: '/spare', value: 2 },
  ],
};

/** Lineage observations span independent edits, births and diagnostic retries. */
export const lineageReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['recursive records with a birth among unchanged positions', recursiveRecords],
  ['formula-supplied objects in unchanged records', formulaRecords],
  ['a recursive refusal retried by an unrelated write', refusedRecursiveRequest],
];
