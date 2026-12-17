import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import {
  dispatchBatch,
  dispatchMount,
  dispatchSetValue,
  dispatchVisitSubtree,
} from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** One public write and the published reading it must leave, copied from the test that asserted it. */
interface WriteOutputStep {
  /** Public write applied to the mounted root. */
  write: (root: DispatchTestNode) => void;
  /** Published reading the step asserts. */
  reading: '__value__' | '__outputValue__';
  /** Expected reading after the step. */
  expected: unknown;
}

/**
 * Write a leaf with an explicit write kind through the settlement entry.
 * @param names - Child names from the root
 * @param value - Written value
 * @param kind - Write kind of the operation
 * @returns A step write
 */
const writeLeaf =
  (names: readonly string[], value: unknown, kind: FieldNodeWriteKind) =>
  (root: DispatchTestNode) =>
    writeSettlementFixture(
      getDispatchNode(root, ...names),
      value,
      kind,
      WriteOption.Overwrite,
    );

const scalarPair: BlueprintSchema = {
  type: 'object',
  properties: {
    value: { type: 'string' },
    sibling: { type: 'number', default: 3 },
  },
};

const hostAndScalar: BlueprintSchema = {
  type: 'object',
  properties: {
    h: {
      type: 'object',
      properties: { v: { type: 'number' }, w: { type: 'number' } },
    },
    s: { type: 'number' },
  },
};

const written = { h: { v: 4, w: 5 }, s: 6 };

/**
 * Build a finite object form with four children per host and string leaves.
 * @param depth - Object levels above the leaves
 * @param leaf - Default of every leaf
 * @returns The authored schema
 */
const nested = (depth: number, leaf: string): BlueprintSchema =>
  depth === 0
    ? { type: 'string', default: leaf }
    : {
        type: 'object',
        properties: Object.fromEntries(
          Array.from({ length: 4 }, (_, index) => [
            'n' + index,
            nested(depth - 1, leaf),
          ]),
        ),
      };

/**
 * Replace every leaf while keeping the shape.
 * @param value - Published output of a nested form
 * @returns The same shape with every leaf suffixed
 */
const changed = (value: unknown): unknown =>
  value && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value).map(([name, child]) => [name, changed(child)]),
      )
    : String(value) + '-changed';

describe('published values after public writes, checked against the reference', () => {
  it.each<[string, BlueprintSchema, unknown, readonly WriteOutputStep[]]>([
    [
      'keeps the general index during a gated write',
      {
        type: 'object',
        properties: {
          toggle: { type: 'boolean', default: false },
          head: {
            type: 'string',
            default: 'h',
            controls: { active: '../toggle === true' },
          },
        },
      },
      undefined,
      [
        {
          write: (root) =>
            dispatchSetValue(getDispatchNode(root, 'toggle'), true),
          reading: '__value__',
          expected: { toggle: true, head: 'h' },
        },
      ],
    ],
    [
      'needs no dirty paths for an eligible nested root write',
      {
        type: 'object',
        properties: {
          a: {
            type: 'object',
            properties: { b: { type: 'string', default: 'before' } },
          },
        },
      },
      undefined,
      [
        {
          write: (root) => dispatchSetValue(root, { a: { b: 'after' } }),
          reading: '__value__',
          expected: { a: { b: 'after' } },
        },
      ],
    ],
    [
      'starts post-order indexing before the first path on a derive-ineligible nested root write',
      {
        type: 'object',
        properties: {
          a: {
            type: 'object',
            properties: {
              b: {
                type: 'string',
                default: 'before',
                controls: { derived: 'undefined' },
              },
            },
          },
        },
      },
      undefined,
      [
        {
          write: (root) => dispatchSetValue(root, { a: { b: 'after' } }),
          reading: '__value__',
          expected: { a: { b: 'after' } },
        },
      ],
    ],
    [
      'does not enter any empty phase on first or later singleton writes',
      scalarPair,
      { value: 'before' },
      ['first', 'later'].map((value) => ({
        write: writeLeaf(['value'], value, FieldNodeWriteKind.Input),
        reading: '__outputValue__' as const,
        expected: { value, sibling: 3 },
      })),
    ],
    [
      'removes fixed writable, latent, wrong-kind and effective-type work on normal scalar writes',
      scalarPair,
      { value: 'before' },
      ['first', 'later'].map((value) => ({
        write: writeLeaf(['value'], value, FieldNodeWriteKind.CallerReplace),
        reading: '__outputValue__' as const,
        expected: { value, sibling: 3 },
      })),
    ],
    [
      'does not skip gates, rule evaluation or rule commits with actual work',
      {
        type: 'object',
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { derived: '../source + 1' } },
          gated: {
            type: 'string',
            default: 'filled',
            controls: {
              active: '../source > 0',
              unsetOnInactive: '../source === 0',
            },
          },
        },
      },
      { source: 1 },
      [
        {
          write: writeLeaf(['source'], 0, FieldNodeWriteKind.Input),
          reading: '__outputValue__',
          expected: { source: 0, target: 1 },
        },
      ],
    ],
    [
      'retains general checks and derived writes when their inputs exist',
      {
        type: 'object',
        properties: {
          value: { type: 'string' },
          copy: { type: 'string', controls: { derived: '../value' } },
        },
      },
      { value: 'before' },
      [
        {
          write: writeLeaf(['value'], 'after', FieldNodeWriteKind.Input),
          reading: '__outputValue__',
          expected: { value: 'after', copy: 'after' },
        },
      ],
    ],
    [
      'retains child selection and fills for a branchless shape change',
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { value: { type: 'string', default: 'filled' } },
            },
          },
        },
      },
      { rows: [] },
      [
        {
          write: writeLeaf(['rows'], [{}], FieldNodeWriteKind.CallerReplace),
          reading: '__outputValue__',
          expected: { rows: [{ value: 'filled' }] },
        },
      ],
    ],
    [
      'keeps path bookkeeping for batch',
      hostAndScalar,
      { h: { v: 1, w: 2 }, s: 3 },
      [
        {
          write: (root) =>
            dispatchBatch(root, () => {
              dispatchSetValue(getDispatchNode(root, 'h'), { v: 4, w: 5 });
              dispatchSetValue(getDispatchNode(root, 's'), 6);
            }),
          reading: '__outputValue__',
          expected: written,
        },
      ],
    ],
    [
      'keeps path bookkeeping for visit',
      hostAndScalar,
      { h: { v: 1, w: 2 }, s: 3 },
      [
        {
          write: (root) =>
            dispatchVisitSubtree(root, (node) => {
              if (node !== root) return;
              dispatchSetValue(getDispatchNode(root, 'h'), { v: 4, w: 5 });
              dispatchSetValue(getDispatchNode(root, 's'), 6);
            }),
          reading: '__outputValue__',
          expected: written,
        },
      ],
    ],
    [
      'keeps path bookkeeping for load',
      hostAndScalar,
      { h: { v: 1, w: 2 }, s: 3 },
      [
        {
          write: (root) => dispatchMount(root, written),
          reading: '__outputValue__',
          expected: written,
        },
      ],
    ],
    [
      'keeps path bookkeeping for automatic',
      hostAndScalar,
      { h: { v: 1, w: 2 }, s: 3 },
      [
        {
          write: (root) =>
            writeSettlementFixture(
              root,
              written,
              FieldNodeWriteKind.Automatic,
              WriteOption.Overwrite,
            ),
          reading: '__outputValue__',
          expected: written,
        },
      ],
    ],
    [
      'keeps path bookkeeping while correcting an existing misfit',
      hostAndScalar,
      { h: { v: 1, w: 2 }, s: 3 },
      [
        {
          write: (root) => {
            dispatchSetValue(getDispatchNode(root, 'h', 'v'), 'wrong');
            dispatchSetValue(root, written);
          },
          reading: '__outputValue__',
          expected: written,
        },
      ],
    ],
    [
      'admits a static array replacement that retains the item count',
      { type: 'array', items: { type: 'number' } },
      [1, 2, 3],
      [
        {
          write: (root) => dispatchSetValue(root, [4, 5, 6]),
          reading: '__outputValue__',
          expected: [4, 5, 6],
        },
      ],
    ],
    [
      'falls back after a nested array count changes, retaining earlier marked siblings',
      {
        type: 'object',
        properties: {
          first: { type: 'number' },
          rows: { type: 'array', items: { type: 'number' } },
        },
      },
      { first: 1, rows: [1, 2] },
      [
        {
          write: (root) => dispatchSetValue(root, { first: 2, rows: [3, 4, 5] }),
          reading: '__outputValue__',
          expected: { first: 2, rows: [3, 4, 5] },
        },
        {
          write: (root) => dispatchSetValue(root, { first: 3, rows: [4, 5, 6] }),
          reading: '__outputValue__',
          expected: { first: 3, rows: [4, 5, 6] },
        },
      ],
    ],
  ])('%s', (_, schema, input, steps) => {
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, input);
      for (const { write, reading, expected } of steps) {
        write(root);
        expect(root[reading]).toEqual(expected);
      }
    });
  });

  it('keeps appearance fills and array finalization when their inputs exist', () => {
    const schema: BlueprintSchema = {
      type: 'array',
      items: {
        type: 'object',
        properties: { value: { type: 'string', default: 'filled' } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      writeLeaf([], [{}], FieldNodeWriteKind.CallerReplace)(root);
      expect(root.__outputValue__).toEqual([{ value: 'filled' }]);
      const departed = root.children![0];
      writeLeaf([], [], FieldNodeWriteKind.CallerReplace)(root);
      expect(root.__outputValue__).toEqual([]);
      expect(departed.isDetached).toBe(true);
    });
  });

  it('retains gate visits, appearance fills and exit when a declaration changes', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        gated: {
          type: 'string',
          default: 'filled',
          controls: { active: '../flag' },
        },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { flag: false });
      writeLeaf(['flag'], true, FieldNodeWriteKind.Input)(root);
      expect(root.__outputValue__).toEqual({ flag: true, gated: 'filled' });
      const gated = getDispatchNode(root, 'gated');
      writeLeaf(['flag'], false, FieldNodeWriteKind.Input)(root);
      expect(gated.isDetached).toBe(true);
      expect(root.__outputValue__).toEqual({ flag: false });
    });
  });

  // The nested forms are reduced from depth 6 (5,461 nodes) to depth 2 (21 nodes); the behavior does not depend on size.
  it('nested bulk write publishes every changed leaf', () => {
    const schema = nested(2, 'leaf');
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const input = changed(root.__outputValue__);
      dispatchSetValue(root, input);
      expect(root.__outputValue__).toEqual(input);
    });
  });

  it('falls back for partial writes and preserves omitted keys', () => {
    const schema = nested(2, 'before');
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const previous = root.children![1].__outputValue__;
      dispatchSetValue(root, { n0: { n0: 'partial' } }, WriteOption.Merge);
      expect(root.children![1].__outputValue__).toBe(previous);
    });
  });

  it('falls back for missing keys and wrong-kind hosts without losing preceding writes', () => {
    const schema = nested(2, 'before');
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      dispatchSetValue(root, { n0: { n0: 'changed' }, n1: null });
      expect(Object(root.__outputValue__).n0.n0).toBe('changed');
      expect(Object(root.__outputValue__).n1).toEqual(undefined);
    });
  });
});
