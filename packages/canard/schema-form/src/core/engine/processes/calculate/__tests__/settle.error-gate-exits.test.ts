import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
  settleFieldNodeContext,
} from '../processes/translate';
import {
  hasRetainedSlotOwnSource,
  readRetainedSlotSource,
} from './fixtures/readRetainedSlotSource';

// filid:contract settle-gates-error-exits
describe('throwing gate exit isolation', () => {

  it('ERROR-125 a throwing ancestor gate clears its departing children and keeps the source of an earlier child exit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        k: { type: 'boolean' },
        z: { type: 'string' },
        h: {
          type: 'object',
          controls: {
            active: '@.gate()',
            unsetOnInactive: true,
          },
          properties: {
            d: { type: 'string', controls: { active: '../../k' } },
            e: { type: 'string' },
          },
        },
      },
    });
    root.runtime.context = { gate: () => true };
    loadFieldNodeAtMount(
      root,
      { k: true, h: { d: 'D', e: 'E' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.k,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(readRetainedSlotSource(root, '/h/d', 'string')).toBe('D');
    expect(() =>
      settleFieldNodeContext(root, {
        gate: () => {
          throw new Error('gate');
        },
      }),
    ).toThrow('Gate evaluation failed');
    expect(() =>
      writeFieldNode(
        root,
        { z: 'go' },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      ),
    ).toThrow('Gate evaluation failed');
    expect(root.__childrenByName__?.h).toBeUndefined();
    expect(readRetainedSlotSource(root, '/h/e', 'string')).toBeUndefined();
    expect(readRetainedSlotSource(root, '/h/d', 'string')).toBe('D');
  });

  it('ERROR-125 throwing gate preserves its exit while another clears and derive runs', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        source: { type: 'string' },
        bad: {
          type: 'object',
          properties: {
            child: { type: 'string' },
          },
          controls: {
            active: '@.gate()',
            unsetOnInactive: true,
          },
        },
        other: {
          type: 'string',
          controls: {
            active: '../flag',
            unsetOnInactive: true,
          },
        },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    });
    root.runtime.context = { gate: () => true };
    loadFieldNodeAtMount(
      root,
      { flag: true, source: 'A', bad: { child: 'B' }, other: 'O' },
      WriteOption.Overwrite,
    );
    expect(() =>
      settleFieldNodeContext(root, {
        gate: () => {
          throw new Error('gate');
        },
      }),
    ).toThrow('Gate evaluation failed');
    expect(() =>
      writeFieldNode(
        root,
        { flag: false, source: 'C' },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      ),
    ).toThrow('Gate evaluation failed');
    expect(root.__childrenByName__?.bad).toBeUndefined();
    expect(root.__childrenByName__?.other).toBeUndefined();
    expect(
      readRetainedSlotSource(root, '/bad/child', 'string'),
    ).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/other', 'string')).toBe(false);
    expect(root.__childrenByName__?.target?.source).toBe('C');
  });
});
