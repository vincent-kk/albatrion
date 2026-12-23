import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { WriteOption } from '../../../foundations/types/value';
import {
  dispatchBatch,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchSetValue,
  dispatchVisitSubtree,
  readFieldNodeRevision,
  subscribeFieldNode,
} from '../../dispatch';
import { readFieldNodeDefaultValue } from '../processes/reflect';
import { replaySameValueWrites } from './fixtures/replaySameValueWrites';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => vi.restoreAllMocks());

/**
 * Root holding a host `h` whose `field` carries the given controls, beside a sibling leaf.
 * @param controls - Controls of the host's `field`; empty for a static form
 * @returns Authored schema
 */
const hostWith = (controls: Record<string, unknown>): BlueprintSchema => ({
  type: 'object',
  properties: {
    h: {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        key: { type: 'number' },
        field: { type: 'number', controls },
      },
    },
    s: { type: 'string' },
    rows: {
      type: 'array',
      items: { type: 'array', items: { type: 'number' } },
    },
  },
});

/** Two sibling hosts, `a` holding an array of arrays, so latent source and misfits can sit inside or outside the written host. */
const SCOPED: BlueprintSchema = {
  type: 'object',
  properties: {
    a: {
      type: 'object',
      properties: {
        v: { type: 'number' },
        rows: {
          type: 'array',
          items: { type: 'array', items: { type: 'number' } },
        },
      },
    },
    b: { type: 'object', properties: { w: { type: 'number' } } },
  },
};

/** Mounted source of `SCOPED`. */
const SCOPED_INPUT = { a: { v: 1, rows: [[1], [2]] }, b: { w: 2 } };

/** Mounted source of `hostWith`. */
const INPUT = { h: { flag: true, key: 1, field: 2 }, s: 's', rows: [[1], [2]] };

/**
 * Read the host `h`.
 * @param root - Root of a `hostWith` tree
 * @returns The host record
 */
const hostOf = (root: DispatchTestNode): DispatchTestNode =>
  root.__childrenByName__!.h;

/**
 * Expect that `b.w` keeps no text it cannot read.
 * @param root - The root after a write that left the text out
 */
const expectEnded = (root: DispatchTestNode): void => {
  const { b } = root.__childrenByName__!;
  expect(b.__childrenByName__!.w.source).toBeUndefined();
  expect(b.__outputValue__).toEqual({ x: 3 });
  expect(root.runtime.misfitPaths.size).toBe(0);
};

describe('same-value admission declines and the general path settles', () => {
  it.each<[string, Record<string, unknown>]>([
    ['gate', { active: '../flag' }],
    ['expression', { readOnly: '../flag' }],
    ['derive', { derived: '../key + 1' }],
    ['watch', { watch: ['../key'] }],
  ])('%s', async (_, controls) => {
    await replaySameValueWrites(hostWith(controls), INPUT, [
      (root) => dispatchSetValue(hostOf(root), hostOf(root).__outputValue__),
    ]);
  });

  it('a static control form admits the same write', async () => {
    await replaySameValueWrites(hostWith({}), INPUT, [
      (root) => dispatchSetValue(hostOf(root), hostOf(root).__outputValue__),
    ]);
  });

  it('ignored detached writes create no latent source and permit subsequent same-value admission', async () => {
    let popped: DispatchTestNode | undefined;
    await replaySameValueWrites(SCOPED, SCOPED_INPUT, [
      (root) => {
        const rows = root.__childrenByName__!.a.__childrenByName__!.rows;
        popped = rows.children![1];
        return dispatchPop(rows);
      },
      () => dispatchPush(popped!, 5),
      (root) =>
        dispatchSetValue(root.__childrenByName__!.b.__childrenByName__!.w, 3),
      (root) => {
        expect(root.runtime.misfitPaths.size).toBe(0);
        return dispatchSetValue(
          root.__childrenByName__!.b,
          root.__childrenByName__!.b.__outputValue__,
        );
      },
      (root) =>
        dispatchSetValue(
          root.__childrenByName__!.a,
          { v: 1 },
          WriteOption.Merge,
        ),
    ]);
  });

  it('a root same-value write is admitted after an ignored detached write', async () => {
    let popped: DispatchTestNode | undefined;
    await replaySameValueWrites(SCOPED, SCOPED_INPUT, [
      (root) => {
        const rows = root.__childrenByName__!.a.__childrenByName__!.rows;
        popped = rows.children![1];
        return dispatchPop(rows);
      },
      () => dispatchPush(popped!, 5),
      (root) =>
        dispatchSetValue(root.__childrenByName__!.b.__childrenByName__!.w, 3),
      (root) => {
        dispatchSetValue(root, root.__outputValue__);
      },
    ]);
  });

  it('a misfit under the written host declines; a misfit outside it does not', async () => {
    // `x` keeps the output of `b` equal to its own value; without it the output is absent and clears `b`.
    const schema = {
      ...SCOPED,
      properties: {
        ...(SCOPED.properties as object),
        b: {
          type: 'object',
          properties: { w: { type: 'number' }, x: { type: 'number' } },
        },
      },
    } as BlueprintSchema;
    await replaySameValueWrites(schema, { ...SCOPED_INPUT, b: { w: 'text', x: 3 } }, [
      (root) => {
        expect(root.runtime.misfitPaths.size).toBeGreaterThan(0);
        return dispatchSetValue(
          root.__childrenByName__!.a,
          root.__childrenByName__!.a.__outputValue__,
        );
      },
      (root) => {
        // The output leaves out the text it could not read, so the write ends it. The step reference keeps it.
        dispatchSetValue(
          root.__childrenByName__!.b,
          root.__childrenByName__!.b.__outputValue__,
        );
        expectEnded(root);
      },
      (root) => {
        dispatchSetValue(root, root.__outputValue__);
        expectEnded(root);
        expect(root.__outputValue__).toEqual({
          a: { v: 1, rows: [[1], [2]] },
          b: { x: 3 },
        });
      },
    ], 1);
  });

  it('a misfit below the root is ended by an equal root write without rows', async () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        a: { type: 'object', properties: { v: { type: 'number' } } },
        b: {
          type: 'object',
          properties: { w: { type: 'number' }, x: { type: 'number' } },
        },
      },
    };
    const input = { a: { v: 1 }, b: { w: 'text', x: 3 } };
    await replaySameValueWrites(schema, input, [
      (root) => {
        dispatchSetValue(root, root.__outputValue__);
        expectEnded(root);
        expect(root.__outputValue__).toEqual({ a: { v: 1 }, b: { x: 3 } });
      },
    ], 0);
  });

  it('keeps same-value records through load, batch, and a visit with writes', () => {
    const schema = hostWith({});
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, INPUT);
      const host = hostOf(root);
      const sibling = root.__childrenByName__!.s;
      const hostValue = host.__value__;
      const hostOutput = host.__outputValue__;
      const expectUnchangedHost = () => {
        expect(host.__value__).toBe(hostValue);
        expect(host.__outputValue__).toBe(hostOutput);
        expect(readFieldNodeDefaultValue(host)).toEqual(INPUT.h);
        expect(root.runtime.misfitPaths.size).toBe(0);
        expect(root.runtime.globalErrors).toBeUndefined();
      };
      const delivered: [string, number][] = [];
      dispatchVisitSubtree(root, (node) => {
        subscribeFieldNode(node, ({ type }) =>
          delivered.push([node.path, type]),
        );
      });
      dispatchMount(root, root.__outputValue__);
      expect(hostOf(root)).toBe(host);
      expect(root.__childrenByName__!.s).toBe(sibling);
      expect(root.__outputValue__).toEqual(INPUT);
      expect(delivered).toEqual([]);
      expectUnchangedHost();

      const revision = readFieldNodeRevision(host);
      const repeatHostAndWrite = (value: string) => {
        dispatchSetValue(host, host.__outputValue__);
        dispatchSetValue(sibling, value);
      };
      const valueAndRefresh =
        FieldNodeEventType.UpdateValue | FieldNodeEventType.RequestRefresh;
      const changedPaths = [['', valueAndRefresh], ['/s', valueAndRefresh]];

      dispatchBatch(root, () => repeatHostAndWrite('t'));
      expect(delivered.splice(0)).toEqual(changedPaths);
      expect(root.__outputValue__).toEqual({ ...INPUT, s: 't' });
      expectUnchangedHost();
      dispatchVisitSubtree(root, (node) => {
        if (node === root) repeatHostAndWrite('u');
      });
      expect(delivered).toEqual(changedPaths);
      expect(root.__outputValue__).toEqual({ ...INPUT, s: 'u' });
      expectUnchangedHost();
      expect(readFieldNodeRevision(host)).toBe(revision);
    });
  });

  it('a detached host and a changed key set', async () => {
    let detached: DispatchTestNode | undefined;
    await replaySameValueWrites(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { v: { type: 'number' }, w: { type: 'string' } },
        },
      },
      [
        { v: 1, w: 'a' },
        { v: 2, w: 'b' },
      ],
      [
        (root) => {
          detached = root.children![1];
          return dispatchPop(root);
        },
        () => dispatchSetValue(detached!, { v: 2, w: 'b' }),
        (root) => dispatchSetValue(root.children![0], { v: 1 }),
      ],
    );
  });

  it('automatic fills never take the admission', () => {
    const schema: BlueprintSchema = {
      type: 'array',
      items: {
        type: 'object',
        default: { v: 7 },
        properties: { v: { type: 'number' } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, [{ v: 1 }], {
        deferValidation: true,
      });
      dispatchPush(root);
      expect(root.__outputValue__).toEqual([{ v: 1 }, { v: 7 }]);
    });
  });
});
