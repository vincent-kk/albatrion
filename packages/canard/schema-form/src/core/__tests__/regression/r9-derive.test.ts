import { describe, expect, it } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

const conflictTree = () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      dep: { type: 'number' },
      src: {
        type: 'number',
        controls: {
          injectTo: (value: unknown) => ({ '../target': `I:${value}` }),
        },
      },
      target: { type: 'string', controls: { derived: '"D:" + ../dep' } },
    },
  });
  root.setValue({ dep: 1, src: 2 });
  return root;
};

const suppressionTree = () => {
  const initialInput = {
    src: 2,
    derived: 90,
    injected: 80,
    hidden: 'raw',
    on: false,
  };
  const { root } = makeFieldNodeTree(
    {
      type: 'object',
      properties: {
        src: {
          type: 'number',
          controls: {
            injectTo: (value: unknown) => ({
              '../injected': Number(value) * 10,
            }),
          },
        },
        filled: { type: 'string', default: 'D' },
        expression: { type: 'string', controls: { default: 'E' } },
        derived: { type: 'number', controls: { derived: '../src * 2' } },
        injected: { type: 'number' },
        hidden: { type: 'string', controls: { active: false } },
        on: { type: 'boolean' },
      },
      allOf: [
        {
          controls: { active: './on === true' },
          properties: {
            later: { type: 'string', default: 'L' },
          },
        },
      ],
    },
    { snapshot: initialInput },
  );
  (
    Reflect.get(root, 'runtime') as { disableAutomaticWrites: boolean }
  ).disableAutomaticWrites = true;
  root.setValue(initialInput);
  return root;
};

const budgetTree = () => {
  const { root } = makeFieldNodeTree({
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
  });
  try {
    root.setValue({ a: 0, b: 0 });
  } catch {
    /* expected budget error */
  }
  return root;
};

// filid:contract factory-single-path
describe('round9 PR-3 derive regression', () => {

  it('r9.mjs:128 SETTLE-004 injectTo writes the target after its formula has evaluated', () => {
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

  for (const [title, check] of [
    [
      'r9.mjs:151 WRITE-015 suppresses ordinary default',
      (root: ReturnType<typeof suppressionTree>) =>
        expect(root.find('/filled')?.source).toBeUndefined(),
    ],
    [
      'r9.mjs:152 WRITE-015 suppresses controls.default',
      (root: ReturnType<typeof suppressionTree>) =>
        expect(root.find('/expression')?.source).toBeUndefined(),
    ],
    [
      'r9.mjs:153 WRITE-015 preserves caller derived source',
      (root: ReturnType<typeof suppressionTree>) =>
        expect(root.find('/derived')?.source).toBe(90),
    ],
    [
      'r9.mjs:154 WRITE-015 preserves caller injectTo target',
      (root: ReturnType<typeof suppressionTree>) =>
        expect(root.find('/injected')?.source).toBe(80),
    ],
    [
      'r9.mjs:156 WRITE-015 still projects inactive nodes out',
      (root: ReturnType<typeof suppressionTree>) =>
        expect(root.outputValue).not.toHaveProperty('hidden'),
    ],
  ] as const) {
    it(title, () => check(suppressionTree()));
  }

  const afterUserWrites = () => {
    const root = suppressionTree();
    root.find('/src')?.setValue(3);
    root.find('/on')?.setValue(true);
    return root;
  };
  it('r9.mjs:159 WRITE-015 Form suppression keeps derived caller source', () => {
    expect(afterUserWrites().find('/derived')?.source).toBe(90);
  });
  it('r9.mjs:160 WRITE-015 Form suppression keeps injection target source', () => {
    expect(afterUserWrites().find('/injected')?.source).toBe(80);
  });
  it('r9.mjs:161 WRITE-015 Form suppression leaves new node unfilled', () => {
    expect(afterUserWrites().find('/later')?.source).toBeUndefined();
  });
  it('r9.mjs:162 WRITE-015 suppressed birth is not retried', () => {
    expect(afterUserWrites().find('/filled')?.source).toBeUndefined();
  });
  it('r9.mjs:164 WRITE-015 per-load enable overrides Form suppression', () => {
    const root = suppressionTree();
    root.resetSubtree(
      SetValueOption.Overwrite | SetValueOption.EnableAutomaticWrites,
    );
    expect(root.find('/filled')?.source).toBe('D');
  });

  it('r9.mjs:176 ERROR-070 feedback degrades after exhausting budget', () => {
    expect(budgetTree().diagnostics.status).toBe('degraded');
  });
  it('r9.mjs:177 ERROR-070 reports 64 when the injection budget is exhausted', () => {
    const { diagnostics } = budgetTree();
    expect(diagnostics.exceededBudget).toBe('inject');
    expect(diagnostics.iterations).toBe(64);
  });
  it('r9.mjs:178 SETTLE-011 commits the first solved values on budget failure', () => {
    expect(budgetTree().outputValue).toEqual({ a: 1, b: 0 });
  });
  it('r9.mjs:179 SETTLE-011 output value agrees with committed source', () => {
    const root = budgetTree();
    expect(root.outputValue).toEqual({
      a: root.find('/a')?.source,
      b: root.find('/b')?.source,
    });
  });
  it('r9.mjs:180 SETTLE-011 retains no automatic feedback writes', () => {
    const root = budgetTree();
    expect([root.find('/a')?.source, root.find('/b')?.source]).toEqual([1, 0]);
  });
});
