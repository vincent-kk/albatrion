import { describe, expect, it } from 'vitest';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

// filid:contract factory-single-path
describe('round9 derive edge cases', () => {

  const clearedObject = () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../clear !== true', unsetOnInactive: true },
          properties: { x: { type: 'string', default: 'D' } },
        },
      },
    });
    root.setValue({ clear: false, group: { x: 'loaded' } });
    root.find('/clear')?.setValue(true);
    return root;
  };

  it('edge-cases.mjs:31 a departing object clears descendant sources', () => {
    expect(clearedObject().inactiveValues).toEqual([]);
  });
  it('edge-cases.mjs:32 cleared object emits no value', () => {
    expect(clearedObject().outputValue).toEqual({ clear: true });
  });
  it('edge-cases.mjs:40 automatic injectTo overwrite does not refill a child', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        src: {
          type: 'string',
          controls: { injectTo: () => ({ '../group': {} }) },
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

  const budgetTree = () =>
    makeFieldNodeTree({
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            derived: '../b + 1',
            injectTo: (value: unknown) => ({ '../b': Number(value) + 1 }),
          },
        },
        b: { type: 'number' },
      },
    }).root;

  it('edge-cases.mjs:76 ERROR-070 throws on a derive budget breach', () => {
    const root = budgetTree();
    expect(() => root.setValue({ a: 0, b: 0 })).toThrow();
  });
  it('edge-cases.mjs:77 ERROR-070 keeps the caller write and its derived value after the throw', () => {
    const root = budgetTree();
    try {
      root.setValue({ a: 0, b: 0 });
    } catch {
      /* expected budget error */
    }
    expect(root.outputValue).toEqual({ a: 1, b: 0 });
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
      exceededBudget: 'derive',
    });
  });
});
