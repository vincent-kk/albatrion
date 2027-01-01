import { describe, expect, it } from 'vitest';

import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';
import { SchemaFormError } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { settleFieldNodeItems } from '../processes/translate';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';

// filid:contract settle-array-rekey
describe('array path movement', () => {
  it('NODE-044 ignores writes through popped and removed references', () => {
    const { root } = createTestTree({
      type: 'array',
      items: { type: 'string' },
    });
    writeSettlementFixture(
      root,
      ['a', 'b'],
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const popped = root.children![1];
    expect(settleFieldNodeItems(root, { kind: 'pop' })).toBe('b');
    writeSettlementFixture(
      popped,
      'latent',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/1', 'string')).toBeUndefined();
    const removed = root.children![0];
    settleFieldNodeItems(root, { kind: 'push', value: 'c' });
    expect(settleFieldNodeItems(root, { kind: 'remove', index: 0 })).toBe('a');
    const commit = root.runtime.commitNumber;
    writeSettlementFixture(
      removed,
      'ignored',
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.runtime.commitNumber).toBe(commit);
    expect(root.__value__).toEqual(['c']);
    expect(hasRetainedSlotOwnSource(root, '/0', 'string')).toBe(false);
  });

  it('NODE-044 ignores a detached array verb', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        show: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../show' },
          items: { type: 'string' },
        },
      },
    });
    writeSettlementFixture(
      root,
      { show: true, list: ['a'] },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const former = root.__childrenByName__!.list;
    writeSettlementFixture(
      root.__childrenByName__!.show,
      false,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(former.isDetached).toBe(true);
    expect(settleFieldNodeItems(former, { kind: 'push', value: 'b' })).toBe(1);
    expect(readRetainedSlotSource(root, '/list', 'array')).toEqual(['a']);
    writeSettlementFixture(
      root.__childrenByName__!.show,
      true,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__!.list.__value__).toEqual(['a']);
    const commit = root.runtime.commitNumber;
    settleFieldNodeItems(former, { kind: 'push', value: 'ignored' });
    expect(root.runtime.commitNumber).toBe(commit);
    expect(root.__childrenByName__!.list.__value__).toEqual(['a']);
  });

  it('58C-01 GOAL-073 retains the single budget error and does not reuse a spent key', () => {
    let armed = true;
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            inject: (value: unknown) =>
              armed && typeof value === 'number'
                ? { '': value + 1 }
                : undefined,
          },
        },
        items: { type: 'array', items: { type: 'string' } },
      },
    });
    writeSettlementFixture(
      root,
      { items: ['spent'] },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const host = root.__childrenByName__!.items;
    const removedKey = readRetiredObservation(host.children![0], '__itemKey__');
    expect(settleFieldNodeItems(host, { kind: 'pop' })).toBe('spent');
    let caught: unknown;
    try {
      writeSettlementFixture(
        root.__childrenByName__!.a,
        0,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SchemaFormError);
    if (!(caught instanceof SchemaFormError))
      throw new Error('Missing budget failure');
    expect(caught.code).toBe('SCHEMA_FORM_ERROR.BUDGET_EXCEEDED');
    expect(root.__childrenByName__!.a.__value__).toBeUndefined();
    const spent = readRetiredObservation(host, '__nextItemKey__');
    expect(spent).toBeGreaterThan(0);
    armed = false;
    settleFieldNodeItems(host, { kind: 'push', value: 'caller' });
    expect(readRetiredObservation(host.children![0], '__itemKey__')).toBe(
      spent,
    );
    expect(readRetiredObservation(host.children![0], '__itemKey__')).not.toBe(
      removedKey,
    );
    expect(readRetiredObservation(host, '__nextItemKey__')).toBeGreaterThan(
      spent,
    );
  });

  it('58C-01 GOAL-073 commits no item key that a default allocated inside a settlement ending in a budget error', () => {
    let armed = true;
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: {
          type: 'number',
          controls: {
            inject: (value: unknown) =>
              armed && typeof value === 'number'
                ? { '': value + 1 }
                : undefined,
          },
        },
        items: {
          type: 'array',
          default: ['filled'],
          items: { type: 'string' },
          controls: { active: '../a !== undefined' },
        },
      },
    });
    writeSettlementFixture(
      root,
      {},
      FieldNodeWriteKind.Load,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__!.items).toBeUndefined();
    let caught: unknown;
    try {
      writeSettlementFixture(
        root.__childrenByName__!.a,
        0,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SchemaFormError);
    if (!(caught instanceof SchemaFormError))
      throw new Error('Missing budget failure');
    expect(caught.code).toBe('SCHEMA_FORM_ERROR.BUDGET_EXCEEDED');
    expect(root.__childrenByName__!.a.__value__).toBeUndefined();
    expect(root.__childrenByName__!.items).toBeUndefined();
    armed = false;
    writeSettlementFixture(
      root.__childrenByName__!.a,
      0,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const host = root.__childrenByName__!.items;
    expect(host.__value__).toEqual(['filled']);
    settleFieldNodeItems(host, { kind: 'push', value: 'caller' });
    expect(host.__value__).toEqual(['filled', 'caller']);
    // The keys are those of a form that never failed.
    expect(
      host.children!.map((row) => readRetiredObservation(row, '__itemKey__')),
    ).toEqual([0, 1]);
    expect(readRetiredObservation(host, '__nextItemKey__')).toBe(2);
  });
});
