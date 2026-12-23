import { describe, expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

const conflictTree = () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      dep: { type: 'number' },
      src: {
        type: 'number',
        controls: {
          inject: (value: unknown) => ({ '../target': `I:${value}` }),
        },
      },
      target: { type: 'string', controls: { derived: '"D:" + ../dep' } },
    },
  });
  root.setValue({ dep: 1, src: 2 });
  return root;
};

const BUDGET_SCHEMA = {
  type: 'object',
  properties: {
    a: {
      type: 'number',
      controls: {
        derived: '../b + 1',
        inject: (value: unknown) =>
          value === undefined ? undefined : { '../b': Number(value) + 1 },
      },
    },
    b: { type: 'number' },
  },
};

const budgetTree = () => {
  const { root } = makeFieldNodeTree(BUDGET_SCHEMA);
  // Mounted first: a value written by the input that mounts a form is protected, and the cycle could not run.
  mountFieldNode(root);
  try {
    root.setValue({ a: 0, b: 0 });
  } catch {
    /* expected budget error */
  }
  return root;
};

// filid:contract factory-single-path
describe('round9 PR-3 derive regression', () => {

  it('r9.mjs:128 SETTLE-004 inject writes the target after its formula has evaluated', () => {
    expect(conflictTree().find('/target')?.source).toBe('I:2');
  });
  it('r9.mjs:129 SETTLE-004 competing rules settle without oscillation', () => {
    expect(conflictTree().diagnostics.status).toBe('stable');
  });
  it('r9.mjs:132 SETTLE-004 same-value dependency leaves a manual edit', () => {
    const root = conflictTree();
    root.find('/target')?.setValue('manual');
    root.find('/dep')?.setValue(1);
    expect(root.find('/target')?.source).toBe('manual');
  });
  it('r9.mjs:134 SETTLE-004 changed dependency derives its own target', () => {
    const root = conflictTree();
    root.find('/target')?.setValue('manual');
    root.find('/dep')?.setValue(3);
    expect(root.find('/target')?.source).toBe('D:3');
  });

  it('r9.mjs:176 ERROR-070 feedback degrades after exhausting budget', () => {
    expect(budgetTree().diagnostics.status).toBe('degraded');
  });
  it('r9.mjs:177 ERROR-070 reports the wave limit when the feedback exhausts it', () => {
    const { diagnostics } = budgetTree();
    expect(diagnostics.exceededBudget).toBe('wave');
    expect(diagnostics.iterations).toBe(1024);
  });
  it('r9.mjs:178 SETTLE-011 discards the input on budget failure', () => {
    expect(budgetTree().outputValue).toEqual({});
  });
  it('r9.mjs:179 SETTLE-011 keeps no stored value of the discarded input', () => {
    const root = budgetTree();
    const untouched = makeFieldNodeTree(BUDGET_SCHEMA).root;
    mountFieldNode(untouched);
    expect(root.source).toEqual(untouched.source);
  });
  it('r9.mjs:180 SETTLE-011 keeps neither the written nor an automatic value', () => {
    const root = budgetTree();
    expect([root.find('/a')?.source, root.find('/b')?.source]).toEqual([
      undefined,
      undefined,
    ]);
  });
});
