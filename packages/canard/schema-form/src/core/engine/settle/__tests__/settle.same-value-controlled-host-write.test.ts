import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../blueprint';
import { WriteOption } from '../../types/value';
import {
  dispatchBatch,
  dispatchMount,
  dispatchPop,
  dispatchPush,
  dispatchSetValue,
  dispatchVisitSubtree,
} from '../../write';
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
    await replaySameValueWrites(SCOPED, { ...SCOPED_INPUT, b: { w: 'text' } }, [
      (root) => {
        expect(root.runtime.misfitPaths.size).toBeGreaterThan(0);
        return dispatchSetValue(
          root.__childrenByName__!.a,
          root.__childrenByName__!.a.__outputValue__,
        );
      },
      (root) =>
        dispatchSetValue(
          root.__childrenByName__!.b,
          root.__childrenByName__!.b.__outputValue__,
        ),
      (root) => dispatchSetValue(root, root.__outputValue__),
    ]);
  });

  it('a load, a multi-write batch and a visit walk with two writes', async () => {
    await replaySameValueWrites(hostWith({}), INPUT, [
      (root) => dispatchMount(root, root.__outputValue__),
      (root) =>
        dispatchBatch(root, () => {
          dispatchSetValue(hostOf(root), hostOf(root).__outputValue__);
          dispatchSetValue(root.__childrenByName__!.s, 't');
        }),
      (root) =>
        dispatchVisitSubtree(root, (node) => {
          if (node !== root) return;
          dispatchSetValue(hostOf(root), hostOf(root).__outputValue__);
          dispatchSetValue(root.__childrenByName__!.s, 'u');
        }),
    ]);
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
      dispatchMount(root, [{ v: 1 }], WriteOption.Overwrite, {
        deferValidation: true,
      });
      dispatchPush(root);
      expect(root.__outputValue__).toEqual([{ v: 1 }, { v: 7 }]);
    });
  });
});
