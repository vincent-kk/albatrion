import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../__tests__/step-reference/step';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeFormReset as resetFieldNodeForm,
} from '../entries';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

// filid:contract settle-budget
describe('settle exits and budgets', () => {
  it('SETTLE-005 withdraws a mid-round fill absent from the final shape', () => {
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
    loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
    expect(root.__childrenByName__?.toggle?.source).toBe(true);
    expect(root.__childrenByName__?.transient).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/transient', 'string')).toBe(false);
  });

  it('TEST-069 exit node clears its own source while detached reads stay frozen', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        secret: {
          type: 'string',
          default: 'fresh',
          controls: {
            active: '../flag',
            unsetOnInactive: true,
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, secret: 'held' },
      WriteOption.Overwrite,
    );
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
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.secret).not.toBe(former);
    expect(root.__childrenByName__?.secret?.source).toBe('fresh');
  });

  it('WRITE-032 exit policy reads only the previous committed declarations', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        other: { type: 'boolean' },
        secret: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: true,
          },
        },
      },
      allOf: [
        {
          controls: { active: './other' },
          properties: {
            secret: { type: 'string', controls: { unsetOnInactive: false } },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, other: false, secret: 'old' },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/secret', 'string')).toBe(false);
  });

  it('TEST-069 exit Form clears descendants except their nearer false policy', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../flag' },
          properties: {
            drop: { type: 'string' },
            keep: { type: 'string', controls: { unsetOnInactive: false } },
          },
        },
      },
    });
    root.runtime.unsetOnInactive = true;
    loadFieldNodeAtMount(
      root,
      { flag: true, branch: { drop: 'D', keep: 'K' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(hasRetainedSlotOwnSource(root, '/branch/drop', 'string')).toBe(
      false,
    );
    expect(readRetainedSlotSource(root, '/branch/keep', 'string')).toBe('K');
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.branch?.__childrenByName__?.drop?.source,
    ).toBeUndefined();
    expect(
      root.__childrenByName__?.branch?.__childrenByName__?.keep?.source,
    ).toBe('K');
  });

  it('WRITE-034 a departing host preserves sources of children already inactive', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../flag', unsetOnInactive: true },
          properties: {
            show: { type: 'boolean' },
            drop: { type: 'string', controls: { active: '../show' } },
            keep: {
              type: 'string',
              controls: { active: '../show', unsetOnInactive: false },
            },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      {
        flag: true,
        branch: {
          show: true,
          drop: 'D',
          keep: 'K',
        },
      },
      WriteOption.Overwrite,
    );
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
              controls: { unsetOnInactive: true },
              properties: { zip: { type: 'string' } },
            },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      {
        flag: true,
        addr: {
          city: 'C',
          zip: 'Z',
        },
      },
      WriteOption.Overwrite,
    );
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

  it('WRITE-031 exit clearing leaves an exited object node extras unchanged', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        branch: {
          type: 'object',
          controls: { active: '../flag', unsetOnInactive: true },
          properties: { kept: { type: 'string' } },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { flag: true, branch: { kept: 'K', extra: 'E' } },
      WriteOption.Overwrite,
    );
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

  it('SETTLE-011 and ERROR-204 settle the type selectors reading the caller’s union source', () => {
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
    ).not.toThrow();
    const first = step(schema, undefined, { path: '', value: { a: 0 } });
    expect(root.__outputValue__).toEqual(first.readings.get('')?.output);
    expect(root.__childrenByName__?.a?.source).toBe(0);
    expect(root.runtime.misfitPaths.has('/a')).toBe(false);
    expect(root.runtime.diagnostics).toMatchObject({ status: 'stable' });
    writeFieldNode(
      root.__childrenByName__!.a,
      1,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const second = step(schema, first.state, { path: '/a', value: 1 });
    expect(root.__outputValue__).toEqual(second.readings.get('')?.output);
    expect(root.runtime.diagnostics.status).toBe('stable');
    resetFieldNodeForm(root, { a: 'x' }, WriteOption.Overwrite);
    const reset = step(schema, second.state, {
      kind: 'load',
      value: { a: 'x' },
    });
    expect(root.__outputValue__).toEqual(reset.readings.get('')?.output);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('TEST-067 recursive expansion exhausts the materialization budget', () => {
    const schema = {
      $defs: {
        Node: {
          type: 'object',
          properties: {
            hasChild: { type: 'boolean' },
          },
          if: {
            not: {
              properties: { hasChild: { const: false } },
              required: ['hasChild'],
            },
          },
          then: {
            properties: { child: { $ref: '#/$defs/Node' } },
          },
        },
      },
      $ref: '#/$defs/Node',
    };
    const { root } = createTestTree(schema);
    expect(() =>
      writeFieldNode(
        root,
        { hasChild: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'materialize',
    });
  });

  it('SETTLE-011 keeps the caller source when Solve exhausts its budget', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { active: '!../b' } },
        b: { type: 'boolean', controls: { active: '../a' } },
      },
    });
    expect(() =>
      writeFieldNode(
        root,
        { a: true, b: true },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.source).toEqual({});
    expect(root.__childrenByName__?.a).toBeUndefined();
    expect(root.__childrenByName__?.b).toBeUndefined();
    expect(readRetainedSlotSource(root, '/a')).toBe(true);
    expect(readRetainedSlotSource(root, '/b')).toBe(true);
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'solve',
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
      expect(root.runtime.commitNumber).toBe(1);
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
