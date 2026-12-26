import { describe, expect, it, vi } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

// filid:contract factory-single-path
describe('node creation and dispatch regressions', () => {
  const selfNegatingGate = () =>
    makeFieldNodeTree({
      type: 'object',
      if: { not: { required: ['x'] } },
      then: {
        properties: {
          x: { type: 'number', default: 1 },
        },
        required: ['x'],
      },
    }).root;

  const expectSelfNegatingBudget = () => {
    const root = selfNegatingGate();
    expect(() => root.setValue({})).toThrow();
    expect(root.source).toBeUndefined();
    expect(root.outputValue).toBeUndefined();
    expect(root.find('/x')?.source).toBeUndefined();
    expect(root.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'wave',
      // The limit of 1,024 waves, and one more for each of the two conditions the cycle changes.
      iterations: 1026,
      commit: expect.any(Number),
    });
  };

  it('selfcheck-v5.mjs:220 discards the input of a self-negating shape cycle in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    try {
      expectSelfNegatingBudget();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('selfcheck-v5.mjs:227 discards and throws in development as well', () => {
    vi.unstubAllEnvs();
    try {
      expectSelfNegatingBudget();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('selfcheck-v5.mjs:399 admits children of a wrong-kind host', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        host: {
          type: 'object',
          properties: {
            a: { type: 'string' },
            b: { type: 'string', default: 'BD' },
          },
        },
      },
    });
    root.setValue({ host: { a: 'A', b: 'B', x: 'EXTRA' } });
    root.find('/host')?.setValue(17);
    root.find('/host/a')?.setValue('A2');
    expect(root.outputValue).toEqual({ host: { a: 'A2' } });
    expect(root.find('/host/b')?.source).toBeUndefined();
  });

  it('selfcheck-v5.mjs:571 keeps a null host when lookup cannot address its former child', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        target: {
          type: ['object', 'null'],
          properties: {
            note: { type: 'string' },
            reason: { type: 'string', default: 'because' },
          },
        },
      },
    });
    root.setValue({ target: { note: 'typed', reason: 'edited' } });
    root.setValue({ target: null });
    root.find('/target/note')?.setValue('again');
    expect(root.outputValue).toEqual({ target: null });
  });

  it('selfcheck-v5.mjs:599 keeps a null host when its former children cannot be addressed', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        target: {
          type: ['object', 'null'],
          properties: {
            kind: { type: 'string', default: 'a' },
            note: { type: 'string', default: 'N' },
          },
          oneOf: [
            {
              properties: { aValue: { type: 'string' } },
              controls: { active: './kind === "a"' },
            },
            {
              properties: { bValue: { type: 'string', default: 'B' } },
              controls: { active: './kind === "b"' },
            },
          ],
        },
      },
    });
    root.setValue({ target: { kind: 'b', note: 'seeded', bValue: 'x' } });
    root.setValue({ target: null });
    root.find('/target/note')?.setValue('typed');
    root.find('/target/kind')?.setValue('a');
    root.find('/target/kind')?.setValue('b');
    expect(root.outputValue).toEqual({ target: null });
  });

  it('fills appearing children on a first non-load rejected null write', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        kind: { type: 'string', default: 'cat' },
      },
      allOf: [
        {
          controls: { active: './kind === "cat"' },
          properties: {
            meow: { type: 'boolean', default: true },
          },
        },
      ],
    });
    root.setValue(null);
    expect(root.source).toEqual({});
    expect(root.find('/kind')?.source).toBe('cat');
    expect(root.outputValue).toEqual({ kind: 'cat', meow: true });
  });

  it('r8-port.mjs:392 preserves extras order across Merge writes', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        a: { type: 'number' },
      },
    });
    root.setValue({ z: 1, a: 2, m: 3 });
    root.setValue({ q: 4 }, SetValueOption.Merge);
    expect(Object.keys(root.outputValue ?? {})).toEqual(['a', 'z', 'm', 'q']);
    root.setValue({ z: 9 }, SetValueOption.Merge);
    expect(Object.keys(root.outputValue ?? {})).toEqual(['a', 'z', 'm', 'q']);
  });

  it('selfcheck-v5.mjs:623 discards the input of a mutual host gate cycle', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      allOf: [
        {
          if: { not: { required: ['x'] } },
          then: { properties: { y: { type: 'number' } } },
        },
        {
          if: { required: ['y'] },
          then: { properties: { x: { type: 'number' } } },
        },
      ],
    });
    root.setValue({});
    expect(() => root.setValue({ x: 1, y: 1 })).toThrow(
      expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
    );
    expect(root.source).toEqual({});
    expect(root.outputValue).toEqual({});
    expect(root.find('/x')?.source).toBeUndefined();
    expect(root.find('/y')?.source).toBeUndefined();
    expect(root.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'wave',
      commit: expect.any(Number),
    });
  });
});
