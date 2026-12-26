import { describe, expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

// filid:contract factory-single-path
describe('round9 derive edge cases', () => {

  const hiddenObject = () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../clear !== true' },
          properties: { x: { type: 'string', default: 'D' } },
        },
      },
    });
    root.setValue({ clear: false, group: { x: 'loaded' } });
    root.find('/clear')?.setValue(true);
    return root;
  };

  it('edge-cases.mjs:31 a departing object keeps its loaded source', () => {
    expect(hiddenObject().inactiveValues).toEqual([
      { path: '/group', value: { x: 'loaded' } },
    ]);
  });
  it('edge-cases.mjs:32 a departed object emits no value', () => {
    expect(hiddenObject().outputValue).toEqual({ clear: true });
  });
  it('edge-cases.mjs:40 automatic inject overwrite does not refill a child', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        src: {
          type: 'string',
          controls: { inject: () => ({ '../group': {} }) },
        },
        group: {
          type: 'object',
          properties: { x: { type: 'string', default: 'D' } },
        },
      },
    });
    root.setValue({ group: { x: 'loaded' } });
    root.find('/src')?.setValue('edge');
    expect(root.find('/group/x')?.source).toBeUndefined();
  });

  /** Mounted first: a value written by the input that mounts a form is protected, and the cycle could not run. */
  const budgetTree = () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            derived: '../b + 1',
            inject: (value: unknown) => ({ '../b': Number(value) + 1 }),
          },
        },
        b: { type: 'number' },
      },
    });
    mountFieldNode(root);
    return root;
  };

  it('edge-cases.mjs:76 ERROR-070 throws on a derive budget breach', () => {
    const root = budgetTree();
    expect(() => root.setValue({ a: 0, b: 0 })).toThrow();
  });
  it('edge-cases.mjs:77 ERROR-070 discards the write that exhausts the budget', () => {
    const root = budgetTree();
    try {
      root.setValue({ a: 0, b: 0 });
    } catch {
      /* expected budget error */
    }
    expect(root.outputValue).toEqual({});
    expect([root.find('/a')?.value, root.find('/b')?.value]).toEqual([
      undefined,
      undefined,
    ]);
  });
  it('edge-cases.mjs:78 ERROR-070 leaves a committed tree after the throw', () => {
    const root = budgetTree();
    try {
      root.setValue({ a: 0, b: 0 });
    } catch {
      /* expected budget error */
    }
    expect(root.diagnostics).toMatchObject({
      status: 'degraded',
      exceededBudget: 'wave',
    });
  });
});
