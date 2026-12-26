import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeItems } from '../processes/translate';
import { readFormState } from './fixtures/readFormState';
import { replayArrayEdit } from './fixtures/replayArrayEdit';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';

afterEach(() => vi.restoreAllMocks());

describe('array verbs at the tail of a root array', () => {
  it('appends nested items, retaining prefix paths and filling only new descendants', () => {
    const { actual, former, result } = replayArrayEdit(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            fill: { type: 'number', default: 7 },
            nested: {
              type: 'array',
              items: {
                type: 'object',
                properties: { leaf: { type: 'string' } },
              },
            },
          },
        },
      },
      [{ name: 'old', nested: [{}, {}] }],
      { kind: 'push', value: { name: 'new' } },
    );
    expect(result).toBe(2);
    expect(actual.children![0]).toBe(former[0]);
    expect(actual.__value__).toEqual([
      { name: 'old', fill: 7, nested: [{}, {}] },
      { name: 'new', fill: 7 },
    ]);
  });

  it('removes the last item and preserves detached reads and prefix state', () => {
    const { actual, former, result } = replayArrayEdit(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { name: { type: 'string' } },
        },
      },
      [{ name: 'kept' }, { name: 'removed' }],
      { kind: 'remove', index: 1 },
      (root) => {
        root.children![0].__state__ = { touched: true };
      },
    );
    expect(result).toEqual({ name: 'removed' });
    expect(actual.children![0]).toBe(former[0]);
    expect(former[1].isDetached).toBe(true);
    expect(former[1].__value__).toEqual({ name: 'removed' });
  });

  it('captures identical detached reads for a removed item that watches and has a load snapshot', () => {
    const { former, result } = replayArrayEdit(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            n: { type: 'number' },
            w: { type: 'number', controls: { watch: ['../n'] } },
          },
        },
      },
      [
        { n: 1, w: 2 },
        { n: 3, w: 4 },
      ],
      { kind: 'pop' },
    );
    expect(result).toEqual({ n: 3, w: 4 });
    expect(former[1].__detachedReads__).toBeDefined();
    expect(former[1].isDetached).toBe(true);
  });

  it('falls back for a middle removal that shifts descendant paths', () => {
    const { actual, former, result } = replayArrayEdit(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { name: { type: 'string' } },
        },
      },
      [{ name: 'a' }, { name: 'b' }, { name: 'c' }],
      { kind: 'remove', index: 0 },
    );
    expect(result).toEqual({ name: 'a' });
    expect(actual.children![0]).toBe(former[1]);
    expect(actual.children![0].children![0].path).toBe('/0/name');
  });

  it('keeps tuple extras and dense undefined slots through append and pop', () => {
    const schema: BlueprintSchema = {
      type: 'array',
      prefixItems: [{ type: 'string' }],
      items: false,
    };
    expect(
      replayArrayEdit(schema, ['a', undefined, 'tail'], {
        kind: 'push',
        value: 'next',
      }).result,
    ).toBe(4);
    const { actual, result } = replayArrayEdit(
      schema,
      ['a', undefined, 'tail'],
      { kind: 'pop' },
    );
    expect(actual.extras).toEqual([undefined]);
    expect(result).toBe('tail');
    expect(Object.keys(Object(readFormState(actual).loadSnapshot))).toEqual([
      '0',
      '1',
      '2',
    ]);
  });

  it('retains gated descendants and the gate evaluation order', () => {
    const schema: BlueprintSchema = {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          hidden: { type: 'string', controls: { active: '../show' } },
        },
      },
    };
    const input = [
      { show: false, hidden: 'secret' },
      { show: true, hidden: 'visible' },
    ];
    expect(
      replayArrayEdit(schema, input, {
        kind: 'push',
        value: { show: false, hidden: 'new' },
      }).result,
    ).toBe(3);
    expect(replayArrayEdit(schema, input, { kind: 'pop' }).result).toEqual({
      show: true,
      hidden: 'visible',
    });
  });

  it('falls back for push onto a gated-out prefix', () => {
    const { result } = replayArrayEdit(
      {
        type: 'array',
        items: { type: 'string', controls: { active: 'false' } },
      },
      ['secret'],
      { kind: 'push', value: 'new' },
    );
    expect(result).toBe(2);
  });

  it('pops the only gated-out slot through the tail path, returning its latent source', () => {
    const { result } = replayArrayEdit(
      {
        type: 'array',
        items: { type: 'string', controls: { active: 'false' } },
      },
      ['secret'],
      { kind: 'pop' },
    );
    expect(result).toBe('secret');
  });

  it('clears all tail slots through the tail path and handles wrong-kind append through the general route', () => {
    expect(
      replayArrayEdit({ type: 'array', items: { type: 'number' } }, [1, 2], {
        kind: 'clear',
      }).result,
    ).toBeUndefined();
    expect(
      replayArrayEdit({ type: 'array', items: { type: 'number' } }, null, {
        kind: 'push',
        value: 3,
      }).result,
    ).toBe(1);
  });
});

it('appends and removes the last item of an object array', () => {
  const schema: BlueprintSchema = {
    type: 'array',
    items: { type: 'object', properties: { value: { type: 'string' } } },
  };
  runOnStepReference(schema, () => {
    const { root } = createTestTree(schema);
    writeSettlementFixture(
      root,
      [{ value: 'a' }, { value: 'b' }],
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      settleFieldNodeItems(root, { kind: 'push', value: { value: 'c' } }),
    ).toBe(3);
    expect(settleFieldNodeItems(root, { kind: 'pop' })).toEqual({ value: 'c' });
    expect(root.__value__).toEqual([{ value: 'a' }, { value: 'b' }]);
  });
});

it('returns the complete retained source of a gated-out object item, which an update leaves as it is', () => {
  const schema: BlueprintSchema = {
    type: 'array',
    items: {
      type: 'object',
      controls: { active: 'false' },
      properties: { a: { type: 'string' } },
    },
  };
  runOnWaveReference(schema, () => {
    const { root } = createTestTree(schema);
    writeSettlementFixture(
      root,
      [{ a: 'A' }, { a: 'C' }, { a: 'D' }],
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(
      settleFieldNodeItems(root, {
        kind: 'update',
        index: 0,
        value: { a: 'B' },
      }),
    ).toEqual({ a: 'A' });
    expect(settleFieldNodeItems(root, { kind: 'remove', index: 0 })).toEqual({
      a: 'A',
    });
    expect(settleFieldNodeItems(root, { kind: 'pop' })).toEqual({ a: 'D' });
    expect(
      settleFieldNodeItems(root, {
        kind: 'update',
        index: 0,
        value: { a: 'E' },
      }),
    ).toEqual({ a: 'C' });
    expect(settleFieldNodeItems(root, { kind: 'pop' })).toEqual({ a: 'C' });
  });
});
