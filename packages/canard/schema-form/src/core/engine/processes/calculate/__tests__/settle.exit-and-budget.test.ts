import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { FormErrorCode } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeFormReset as resetFieldNodeForm,
} from '../processes/translate';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

// filid:contract settle-budget
describe('settle exits and budgets', () => {
  it('SETTLE-005 keeps a mid-round fill of a field absent from the final shape', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        toggle: { type: 'boolean', default: true },
        transient: {
          type: 'string',
          default: 'temporary',
          controls: {
            active: '!../toggle',
          },
        },
      },
    });
    loadFieldNodeAtMount(root, {});
    expect(root.__childrenByName__?.toggle?.source).toBe(true);
    expect(root.__childrenByName__?.transient).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/transient', 'string')).toBe(true);
    expect(readRetainedSlotSource(root, '/transient', 'string')).toBe(
      'temporary',
    );
  });

  it('TEST-069 exit node keeps its own source while detached reads stay frozen', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          default: 'fresh',
          controls: { active: '../flag' },
        },
      },
    });
    loadFieldNodeAtMount(root, { flag: true, secret: 'held' });
    const former = root.__childrenByName__!.secret;
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.secret).toBeUndefined();
    expect(former.source).toBe('held');
    expect(former.isDetached).toBe(true);
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(true);
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.secret).not.toBe(former);
    expect(root.__childrenByName__?.secret?.source).toBe('held');
  });

  it('WRITE-034 a departing host preserves sources of children already inactive', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            show: { type: 'boolean' },
            drop: { type: 'string', controls: { active: '../show' } },
            keep: { type: 'string', controls: { active: '../show' } },
          },
        },
      },
    });
    loadFieldNodeAtMount(root, {
      flag: true,
      branch: {
        show: true,
        drop: 'D',
        keep: 'K',
      },
    });
    writeFieldNode(
      root.__childrenByName__!.branch.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/branch/drop', 'string')).toBe('D');
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/branch/drop', 'string')).toBe(true);
    expect(readRetainedSlotSource(root, '/branch/keep', 'string')).toBe('K');
  });

  it('WRITE-034 a host that stays live keeps the source of its departing child', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        addr: { type: 'object', properties: { city: { type: 'string' } } },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            addr: {
              type: 'object',
              properties: { zip: { type: 'string' } },
            },
          },
        },
      ],
    });
    loadFieldNodeAtMount(root, {
      flag: true,
      addr: {
        city: 'C',
        zip: 'Z',
      },
    });
    expect(root.__childrenByName__?.addr?.__childrenByName__?.zip?.source).toBe(
      'Z',
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.addr).toBeDefined();
    expect(
      root.__childrenByName__?.addr?.__childrenByName__?.zip,
    ).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/addr/zip', 'string')).toBe(true);
  });

  it('WRITE-031 exit leaves an exited object node extras unchanged', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../flag' },
          properties: { kept: { type: 'string' } },
        },
      },
    });
    loadFieldNodeAtMount(root, {
      flag: true,
      branch: { kept: 'K', extra: 'E' },
    });
    const former = root.__childrenByName__!.branch;
    const extras = former.extras;
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(former.extras).toBe(extras);
    expect(former.extras).toEqual({ extra: 'E' });
  });

  it('SETTLE-011 and ERROR-204 discard a write whose type selectors read the caller’s union source', () => {
    const schema = {
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
      },
      allOf: [
        {
          controls: { active: './a === "0"' },
          properties: { a: { type: 'boolean' } },
        },
        {
          controls: { active: './a !== "0"' },
          properties: { a: { type: 'string' } },
        },
      ],
    } as const;
    const { root } = createTestTree(schema);
    expect(() =>
      writeFieldNode(
        root,
        { a: 0 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow(expect.objectContaining({ code: FormErrorCode.BudgetExceeded }));
    expect(root.__outputValue__).toBeUndefined();
    expect(root.__childrenByName__?.a?.source).toBeUndefined();
    expect(root.runtime.misfitPaths.has('/a')).toBe(false);
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'wave',
    });
    writeFieldNode(
      root,
      { a: 1 },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__outputValue__).toEqual({ a: '1' });
    expect(root.runtime.diagnostics.status).toBe('stable');
    resetFieldNodeForm(root, { a: 'x' });
    expect(root.__outputValue__).toEqual({ a: 'x' });
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('SETTLE-011 drops the caller source when the waves exhaust their budget', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { active: '!../b' } },
        b: { type: 'boolean', controls: { active: '../a' } },
      },
    });
    loadFieldNodeAtMount(root, {});
    expect(() =>
      writeFieldNode(
        root,
        { a: true, b: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.source).toEqual({});
    expect(root.__childrenByName__?.a?.source).toBeUndefined();
    expect(root.__childrenByName__?.b).toBeUndefined();
    expect(readRetainedSlotSource(root, '/b')).toBeUndefined();
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'wave',
    });
  });

  it('ERROR-070 throws at the end of settlement in production too', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { active: '!../b' } },
        b: { type: 'boolean', controls: { active: '../a' } },
      },
    });
    loadFieldNodeAtMount(root, {});
    vi.stubEnv('NODE_ENV', 'production');
    try {
      expect(() =>
        writeFieldNode(
          root,
          { a: true, b: true },
          FieldNodeWriteKind.CallerReplace,
          WriteOption.Overwrite,
        ),
      ).toThrow();
      expect(root.runtime.commitNumber).toBe(2);
      expect(root.runtime.diagnostics.status).toBe('degraded');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('SETTLE-047 reuses cleared work containers after success and failure', () => {
    const ordinary = createTestTree({ type: 'string' }).root;
    writeFieldNode(
      ordinary,
      'first',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      ordinary,
      'second',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );

    const unstable = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { active: '!../b' } },
        b: { type: 'boolean', controls: { active: '../a' } },
      },
    }).root;
    loadFieldNodeAtMount(unstable, {});
    expect(() =>
      writeFieldNode(
        unstable,
        { a: true, b: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(unstable.__outputValue__).toEqual({});
  });
});
