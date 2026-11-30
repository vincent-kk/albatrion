import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';
import { SchemaFormError } from '@/schema-form/errors';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { readRetainedSlotSource } from '../../__tests__/fixtures/readRetainedSlotSource';
import { hasRetainedSlotOwnSource } from '../../__tests__/fixtures/readRetainedSlotSource';
import { writeSettlementFixture } from '../../__tests__/fixtures/writeSettlementFixture';
import { settleFieldNodeItems } from '../../entries';
import { getGateRegistry } from '../../utils/gates/getGateRegistry';
import { writeFieldNode } from '../../utils/write/writeFieldNode';
import { arrangeFieldNodeItems } from '../arrangeFieldNodeItems';

// filid:contract settle-array-rekey
describe('array path movement', () => {
  it('NODE-051 moves latent sources and registered gates with a live item', () => {
    const { root } = createTestTree({
      type: 'array',
      items: {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          hidden: { type: 'string', controls: { active: '../show' } },
          count: { type: 'number' },
        },
      },
    });
    writeFieldNode(
      root,
      [
        { show: true, hidden: 'visible' },
        { show: false, hidden: 'secret', count: 'wrong' },
      ],
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const shifted = root.children![1];
    expect(hasRetainedSlotOwnSource(root, '/1/hidden', 'string')).toBe(true);
    expect(root.runtime.misfitPaths.has('/1/count')).toBe(true);
    expect(arrangeFieldNodeItems(root, { kind: 'remove', index: 0 })).toEqual({
      show: true,
      hidden: 'visible',
    });
    expect(root.children![0]).toBe(shifted);
    expect(shifted.path).toBe('/0');
    expect(hasRetainedSlotOwnSource(root, '/1/hidden', 'string')).toBe(false);
    expect(readRetainedSlotSource(root, '/0/hidden', 'string')).toBe('secret');
    expect(root.runtime.misfitPaths.has('/1/count')).toBe(false);
    expect(root.runtime.misfitPaths.has('/0/count')).toBe(true);
    expect(
      getGateRegistry(root.runtime).hasRegisteredPathKind('/0', 'object'),
    ).toBe(true);
    expect(
      getGateRegistry(root.runtime).hasRegisteredPathKind('/1', 'object'),
    ).toBe(false);
    writeFieldNode(
      shifted.__childrenByName__!.show,
      true,
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(shifted.__childrenByName__!.hidden.__value__).toBe('secret');
  });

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
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: ['string', 'boolean'] },
        items: {
          type: 'array',
          default: ['filled'],
          items: { type: 'string' },
        },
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
    let caught: unknown;
    try {
      writeSettlementFixture(
        root,
        { a: 0 },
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
    const host = root.__childrenByName__!.items;
    const spent = host.__nextItemKey__;
    expect(spent).toBeGreaterThan(0);
    root.runtime.disableAutomaticWrites = true;
    settleFieldNodeItems(host, { kind: 'push', value: 'caller' });
    expect(host.children![0].__itemKey__).toBe(spent);
    expect(host.__nextItemKey__).toBeGreaterThan(spent);
  });
});
