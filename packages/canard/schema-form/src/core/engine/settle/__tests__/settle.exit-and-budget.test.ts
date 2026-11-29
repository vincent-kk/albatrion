import { describe, expect, it, vi } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount';
import { resetFieldNodeForm } from '../utils/reset/resetFieldNodeForm';
import { getTransitionCap } from '../utils/transition/getTransitionCap';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

// filid:contract settle-budget
describe('settle exits and budgets', () => {
  it('SETTLE-041 counts discriminator and branch active as one fragment in both budgets', () => {
    const { root, blueprint } = createTestTree({
      type: 'object',
      controls: { discriminator: 'kind' },
      oneOf: [
        {
          controls: { active: '!./x' },
          properties: {
            kind: { type: 'string', const: 'a' },
            x: { type: 'number' },
          },
        },
      ],
    });
    expect(getTransitionCap(blueprint)).toBe(2);
    expect(() =>
      writeFieldNode(
        root,
        { kind: 'a', x: 1 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.runtime.diagnostics).toMatchObject({
      cause: 'budget',
      exceededBudget: 'hostWheel',
      iterations: 2,
    });
  });

  it('SETTLE-041 counts one fields active entry across its targets', () => {
    const { root, blueprint } = createTestTree({
      type: 'object',
      properties: { a: { type: 'number' }, b: { type: 'number' } },
      controls: {
        fields: [{ targets: ['a', 'b'], controls: { active: '!./a' } }],
      },
    });
    expect(getTransitionCap(blueprint)).toBe(2);
    expect(() =>
      writeFieldNode(
        root,
        { a: 1, b: 2 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow();
    expect(root.runtime.diagnostics).toMatchObject({
      cause: 'budget',
      exceededBudget: 'hostWheel',
      iterations: 2,
    });
  });

  it('26C-11 attributes a self-negating fragment to the host-wheel ceiling', () => {
    const { root, blueprint } = createTestTree({
      type: 'object',
      if: { not: { required: ['x'] } },
      then: { properties: { x: { type: 'number', default: 1 } } },
    });
    expect(getTransitionCap(blueprint)).toBe(2);
    expect(() =>
      loadFieldNodeAtMount(root, {}, WriteOption.Overwrite),
    ).toThrow();
    expect(root.runtime.diagnostics).toMatchObject({
      cause: 'budget',
      exceededBudget: 'hostWheel',
      iterations: 2,
    });
  });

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

  it('WRITE-034 clears latent descendants of an exiting declaration with false override', () => {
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
    expect(hasRetainedSlotOwnSource(root, '/branch/drop', 'string')).toBe(
      false,
    );
    expect(readRetainedSlotSource(root, '/branch/keep', 'string')).toBe('K');
  });

  it('WRITE-034 applies a departing declaration policy while its host stays live', () => {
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
    expect(hasRetainedSlotOwnSource(root, '/addr/zip', 'string')).toBe(false);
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
    const { root } = createTestTree({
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
    });
    expect(() =>
      writeFieldNode(
        root,
        { a: 0 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).not.toThrow();
    expect(root.__childrenByName__?.a?.source).toBe(0);
    expect(root.runtime.misfitPaths.has('/a')).toBe(true);
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'transition',
      iterations: expect.any(Number),
      commit: 1,
    });
    writeFieldNode(
      root.__childrenByName__!.a,
      1,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.diagnostics.status).toBe('degraded');
    resetFieldNodeForm(root, { a: 'x' }, WriteOption.Overwrite);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('TEST-067 recursion expansion commits Source B and records recursion', () => {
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
      exceededBudget: 'recursion',
    });
  });

  it('SETTLE-011 host wheel budget commits explicit source before throwing', () => {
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
    expect(root.source).toBeUndefined();
    expect(root.__childrenByName__?.a?.source).toBe(true);
    expect(root.__childrenByName__?.b?.source).toBe(true);
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'budget',
      exceededBudget: 'hostWheel',
      commit: 1,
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
    const scratch = ordinary.runtime.settlementScratch;
    expect(scratch?.isInUse).toBe(false);
    expect(scratch?.enteredNodes.size).toBe(0);
    expect(scratch?.writtenInputs.size).toBe(0);
    writeFieldNode(
      ordinary,
      'second',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(ordinary.runtime.settlementScratch).toBe(scratch);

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
    expect(unstable.runtime.settlementScratch?.isInUse).toBe(false);
    expect(unstable.runtime.settlementScratch?.enteredNodes.size).toBe(0);
    expect(unstable.__outputValue__).toEqual({});
    expect(unstable.runtime.settlementScratch?.changedNodes.size).toBe(0);
  });
});
