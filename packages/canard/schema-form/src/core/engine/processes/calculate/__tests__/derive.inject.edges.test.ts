import { describe, expect, it, vi } from 'vitest';

import { createTestTree } from '@/schema-form/core/engine/__tests__/fixtures/createTestTree';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { FormErrorCode } from '@/schema-form/errors';

import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeSubtreeReset as resetFieldNodeSubtree,
} from '../processes/translate';

// filid:contract derive-edge
describe('inject edge boundaries', () => {
  it('CONTROLS-079 null return consumes its source edge', () => {
    const inject = vi.fn((value: unknown) =>
      value === 'A' ? null : value === 'B' ? undefined : { '../target': value },
    );
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string', controls: { inject } },
        target: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { source: 'A' });
    writeFieldNode(
      root.__childrenByName__!['source'],
      'A',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(inject).toHaveBeenCalledOnce();
    expect(root.__childrenByName__?.target?.source).toBeUndefined();
    writeFieldNode(
      root.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBeUndefined();
    expect(inject).toHaveBeenCalledTimes(2);
    writeFieldNode(
      root.__childrenByName__!['source'],
      'C',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('C');
    expect(inject).toHaveBeenCalledTimes(3);
  });

  it('CONTROLS-079 a target below a terminal is written inside its value', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: {
            inject: (value: unknown) =>
              value === 'B' ? { '../source/child': 'X' } : undefined,
          },
        },
      },
    });
    loadFieldNodeAtMount(root, { source: 'A' });
    writeFieldNode(
      root.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.source?.source).toEqual({ child: 'X' });
    expect(root.__outputValue__).toEqual({});
    expect(root.runtime.diagnostics.cause).not.toBe('injectTarget');
  });

  it('CONTROLS-079 rejects the context token as a target', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: { inject: () => ({ '@': 'X' }) },
        },
      },
    });
    expect(() => loadFieldNodeAtMount(root, { source: 'A' })).toThrow();
    expect(root.runtime.diagnostics.cause).toBe('injectTarget');
  });

  it('CONTROLS-079 drops only the failed rule and applies another candidate', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        invalid: {
          type: 'string',
          controls: {
            inject: () => ({ '../absent/@': 'X' }),
          },
        },
        valid: {
          type: 'string',
          controls: {
            inject: () => ({ '../target': 'written' }),
          },
        },
        target: { type: 'string' },
      },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { invalid: 'A', valid: 'B' }),
    ).toThrow();
    expect(root.__childrenByName__?.target?.source).toBe('written');
    expect(root.runtime.diagnostics.cause).toBe('injectTarget');
  });

  it('CONTROLS-079 drops only the entry without a target from a return', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: {
            inject: () => ({
              '../target': 'discard',
              '../absent/@': 'error',
            }),
          },
        },
        target: { type: 'string' },
      },
    });
    expect(() => loadFieldNodeAtMount(root, { source: 'A' })).toThrow();
    expect(root.__childrenByName__?.target?.source).toBe('discard');
    expect(root.runtime.diagnostics.cause).toBe('injectTarget');
  });

  it('ERROR-122 commits the source after an inject function throws', () => {
    const inject = vi.fn(() => {
      throw new Error('boom');
    });
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string', controls: { inject } },
      },
    });
    expect(() => loadFieldNodeAtMount(root, { source: 'A' })).toThrow(
      'Derive expression failed',
    );
    expect(root.__childrenByName__?.['source']?.source).toBe('A');
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
      commit: 1,
    });
    writeFieldNode(
      root.__childrenByName__!['source'],
      'A',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(inject).toHaveBeenCalledOnce();
  });

  it('CONTROLS-079 root ctx has null parent fields', () => {
    const inject = vi.fn((_value: unknown, ctx: Record<string, unknown>) => {
      expect(ctx.parentValue).toBeNull();
      expect(ctx.parentJSONSchema).toBeNull();
      return { './target': 'root' };
    });
    const { root } = createTestTree({
      type: 'object',
      controls: { inject },
      properties: { target: { type: 'string' } },
    });
    loadFieldNodeAtMount(root, {});
    expect(inject).toHaveBeenCalledTimes(2);
    expect(root.__childrenByName__?.target?.source).toBe('root');
  });

  it('SETTLE-049 reset outside the source leaves its injection dormant', () => {
    const inject = vi.fn(() => ({ '../group/target': 'injected' }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string', controls: { inject } },
        group: { type: 'object', properties: { target: { type: 'string' } } },
      },
    });
    loadFieldNodeAtMount(root, { source: 'A', group: {} });
    resetFieldNodeSubtree(root.__childrenByName__!.group);
    expect(inject).toHaveBeenCalledOnce();
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.target?.source,
    ).toBeUndefined();
  });

  it('SETTLE-049 an ancestor rule reacts to the restored child', () => {
    const inject = vi.fn(() => ({ '../target': 'injected' }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        group: {
          type: 'object',
          controls: { inject },
          properties: {
            child: { type: 'string' },
          },
        },
        target: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { group: { child: 'A' } });
    writeFieldNode(
      root.__childrenByName__!.group.__childrenByName__!.child,
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.target,
      'manual',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    resetFieldNodeSubtree(
      root.__childrenByName__!.group.__childrenByName__!.child,
    );
    expect(root.__childrenByName__?.target?.source).toBe('injected');
  });

  it('ERROR-195 accepts a correctly sized virtual tuple', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: {
            inject: () => ({ '../v': ['written'] }),
          },
        },
        real: { type: 'string' },
      },
      options: { virtual: { v: { fields: ['real'] } } },
    });
    loadFieldNodeAtMount(root, { source: 'A' });
    expect(root.__childrenByName__?.real?.source).toBe('written');
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('ERROR-195 exposes the automatic virtual write error code', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: {
          type: 'string',
          controls: {
            inject: () => ({ '../v': null }),
          },
        },
        real: { type: 'string' },
      },
      options: { virtual: { v: { fields: ['real'] } } },
    });
    let caught: unknown;
    try {
      loadFieldNodeAtMount(root, { source: 'A' });
    } catch (error) {
      caught = error;
    }
    expect(caught).toMatchObject({
      code: FormErrorCode.InvalidVirtualNodeValues,
    });
    expect(root.runtime.diagnostics.cause).toBe('writeShape');
  });

  it('29C-01 SETTLE-005 inject first reads the filled source', () => {
    const inject = vi.fn((value: unknown) => ({ '../t': `from-${value}` }));
    const { root } = createTestTree({
      type: 'object',
      properties: {
        c: { type: 'string', default: 'C', controls: { inject } },
        t: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, {});
    expect(inject.mock.calls.map(([value]) => value)).toEqual(['C']);
    expect(root.__childrenByName__?.t?.source).toBe('from-C');
  });

  it('CONTROLS-073 reborn target kind starts its fields derived edge anew', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['target'], controls: { derived: './source' } }],
      },
      properties: {
        enabled: { type: 'boolean' },
        source: { type: 'number' },
      },
      if: { required: ['enabled'] },
      then: {
        properties: {
          target: {
            type: ['number', 'string'],
          },
        },
      },
      else: {
        properties: {
          target: { type: 'number' },
        },
      },
    });
    loadFieldNodeAtMount(root, { source: 10 });
    const oldTarget = root.__childrenByName__!.target;
    expect(oldTarget.blueprintNode.kind).toBe('number');
    writeFieldNode(
      root.__childrenByName__!.enabled,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const newTarget = root.__childrenByName__!.target;
    expect(newTarget).not.toBe(oldTarget);
    expect(newTarget.blueprintNode.kind).toBe('union');
    expect(newTarget.source).toBe(10);
  });

  it('SETTLE-043 all authored kind watches contribute to the derived dependencies', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['target'], controls: { derived: './source' } }],
      },
      properties: {
        flag: { type: 'boolean' },
        source: { type: 'number' },
        a: { type: 'string' },
        b: { type: 'string' },
      },
      if: { required: ['flag'] },
      then: {
        properties: {
          target: { type: 'string', controls: { watch: ['../a'] } },
        },
      },
      else: {
        properties: {
          target: { type: 'number', controls: { watch: ['../b'] } },
        },
      },
    });
    loadFieldNodeAtMount(root, { source: 10, a: 'A', b: 'B' });
    const target = root.__childrenByName__!.target;
    expect(target.blueprintNode.kind).toBe('number');
    writeFieldNode(target, 99, FieldNodeWriteKind.Input, WriteOption.Overwrite);
    writeFieldNode(
      root.__childrenByName__!.a,
      'changed',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.source).toBe(10);
    writeFieldNode(
      root.__childrenByName__!.b,
      'C',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.source).toBe(10);
  });
});
