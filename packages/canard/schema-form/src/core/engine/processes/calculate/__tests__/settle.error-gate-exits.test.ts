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

  it('ERROR-125 a throwing ancestor gate keeps the sources of its departing children and of an earlier child exit', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        k: { type: 'boolean' },
        z: { type: 'string' },
        h: {
          type: 'object',
          controls: { active: '@.gate()' },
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
    ).toThrow(
      'Active expression failed at #/properties/h/controls/active',
    );
    expect(() =>
      writeFieldNode(
        root,
        { z: 'go' },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      ),
    ).toThrow(
      'Active expression failed at #/properties/h/controls/active',
    );
    expect(root.__childrenByName__?.h).toBeUndefined();
    expect(readRetainedSlotSource(root, '/h/e', 'string')).toBe('E');
    expect(readRetainedSlotSource(root, '/h/d', 'string')).toBe('D');
  });

  it('ERROR-125 throwing gate preserves its exit while another field leaves and derive runs', () => {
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
          controls: { active: '@.gate()' },
        },
        other: {
          type: 'string',
          controls: { active: '../flag' },
        },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    });
    root.runtime.context = { gate: () => true };
    loadFieldNodeAtMount(
      root,
      { flag: true, source: 'A', bad: { child: 'B' }, other: 'O' },
    );
    expect(() =>
      settleFieldNodeContext(root, {
        gate: () => {
          throw new Error('gate');
        },
      }),
    ).toThrow(
      'Active expression failed at #/properties/bad/controls/active',
    );
    expect(() =>
      writeFieldNode(
        root,
        { flag: false, source: 'C' },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      ),
    ).toThrow(
      'Active expression failed at #/properties/bad/controls/active',
    );
    expect(root.__childrenByName__?.bad).toBeUndefined();
    expect(root.__childrenByName__?.other).toBeUndefined();
    expect(readRetainedSlotSource(root, '/bad/child', 'string')).toBe('B');
    expect(hasRetainedSlotOwnSource(root, '/other', 'string')).toBe(true);
    expect(root.__childrenByName__?.target?.source).toBe('C');
  });
});
