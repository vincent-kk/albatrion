import { describe, expect, it, vi } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';

import { makeFieldNodeTree } from '../makeFieldNodeTree';

// filid:contract factory-single-path
describe('selfcheck-v5 derive regression', () => {
  it('selfcheck-v5.mjs:274 ERROR-070 A4a discards the write whose injection exhausts its budget', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        t: {
          type: 'number',
          controls: {
            inject: (value: unknown) => ({ '../u': Number(value) + 1 }),
          },
        },
        u: {
          type: 'number',
          controls: {
            inject: (value: unknown) => ({ '../t': Number(value) + 1 }),
          },
        },
      },
    });
    mountFieldNode(root);
    expect(() => root.setValue({ t: 0, u: 0 })).toThrow();
    expect(root.outputValue).toEqual({});
    expect(root.diagnostics).toMatchObject({
      status: 'degraded',
      exceededBudget: 'wave',
    });
  });

  it('selfcheck-v5.mjs:285 FRAGMENT-050 29C-01 A4b keeps the birth-edge write after c retracts', () => {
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
                inject: (value: unknown) => ({ '../t': `from-${value}` }),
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

  it('selfcheck-v5.mjs:297 A4c unchanged source preserves a partial host edit', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        src: {
          type: 'string',
          controls: { inject: () => ({ '../host': 17 }) },
        },
        host: {
          type: 'object',
          properties: {
            a: { type: 'string' },
            b: { type: 'string', default: 'BD' },
          },
        },
      },
    });
    mountFieldNode(root, { src: 'go', host: { a: 'A', b: 'B' } });
    root.resetSubtree();
    expect(root.find('/host/b')?.source).toBe('B');
    root.find('/host/a')?.setValue('A2');
    expect(root.outputValue).toEqual({ src: 'go', host: { a: 'A2', b: 'B' } });
  });

  it('selfcheck-v5.mjs:493 A4-cap same-value source write costs one round', () => {
    let isArmed = false;
    const inject = vi.fn((value: unknown) =>
      isArmed ? { '../n': Math.min(30, Number(value) + 1) } : {},
    );
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        n: { type: 'number', controls: { inject } },
      },
    });
    root.setValue({ n: 0 });
    isArmed = true;
    inject.mockClear();
    root.find('/n')?.setValue(0);
    expect(root.outputValue).toEqual({ n: 0 });
    expect(inject).not.toHaveBeenCalled();
    expect(root.diagnostics.status).toBe('stable');
  });

  it('selfcheck-v5.mjs:504 VALUE-032 A6-automatic creates the host for a descendant write', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        src: {
          type: 'string',
          controls: {
            inject: (value: unknown) => ({ '../host/note': `auto-${value}` }),
          },
        },
        host: {
          type: ['object', 'null'],
          properties: {
            note: { type: 'string' },
            draft: { type: 'string' },
          },
        },
      },
    });
    root.setValue({ src: 'a', host: { note: 'typed' } });
    root.find('/host')?.setValue(null);
    root.find('/src')?.setValue('b');
    expect(root.find('/host')?.source).toEqual({});
    expect(root.outputValue).toEqual({ src: 'b', host: { note: 'auto-b' } });
  });

  it('selfcheck-v5.mjs:655 WRITE-015 ordinary load fills status', () => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        id: { type: 'number' },
        status: { type: 'string', default: 'pending' },
        kind: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './kind === "k"' },
          properties: {
            x: { type: 'string', default: 'X' },
          },
        },
      ],
    });
    root.setValue({ id: 101 });
    expect(root.outputValue).toEqual({
      id: 101,
      status: 'pending',
    });
  });
});
