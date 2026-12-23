import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

const finalShapeTree = (seedDefault: boolean) =>
  makeFieldNodeTree({
    type: 'object',
    properties: {
      seed: { type: 'number', ...(seedDefault ? { default: 1 } : {}) },
      on: {
        type: 'number',
        controls: {
          derived: seedDefault ? '../seed === 1 ? 0 : 1' : '0',
        },
      },
    },
    allOf: [
      {
        controls: { active: './on === 1' },
        properties: { x: { type: 'string', default: 'P' } },
      },
    ],
  }).root;

// filid:contract factory-single-path
describe('round9b final derive shape', () => {
  it('r9b.mjs:102 keeps a fragment whose gate the caller supplied', () => {
    const root = finalShapeTree(false);
    root.setValue({ seed: 1, on: 1 });
    expect(root.find('/x')?.source).toBe('P');
    expect(root.outputValue).toEqual({ seed: 1, on: 1, x: 'P' });
    expect(root.diagnostics.status).toBe('stable');
  });

  it('r9b.mjs:115 keeps the supplied gate while its dependency takes a default', () => {
    const root = finalShapeTree(true);
    root.setValue({ on: 1 });
    expect(root.find('/seed')?.source).toBe(1);
    expect(root.find('/x')?.source).toBe('P');
    expect(root.outputValue).toEqual({ seed: 1, on: 1, x: 'P' });
  });

  it('r9b.mjs:127 keeps caller source after the final shape excludes it', () => {
    const root = finalShapeTree(false);
    root.setValue({ seed: 1, on: 1, x: 'caller' });
    root.find('/on')?.setValue(0);
    expect(root.inactiveValues).toContainEqual({ path: '/x', value: 'caller' });
    expect(root.find('/x')).toBeNull();
    expect(root.outputValue).toEqual({ seed: 1, on: 0 });
  });

  it('r9b.mjs:137 FRAGMENT-050 retracts only intermediate c before commit', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        t: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './t === undefined' },
          properties: {
            c: {
              type: 'string',
              default: 'C',
              controls: {
                inject: (value: unknown) => ({
                  '../t': value === undefined ? undefined : `from-${value}`,
                }),
              },
            },
          },
        },
      ],
    });
    root.setValue({});
    expect(root.outputValue).toEqual({ t: 'from-C' });
    expect(root.find('/c')).toBeNull();
    expect(root.diagnostics.status).toBe('stable');
  });
});
