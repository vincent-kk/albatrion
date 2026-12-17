import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
} from '../processes/translate';

// filid:contract settle-derive-locality
describe('derive rule locality', () => {
  it('FRAGMENT-050 reactivated shared declaration recomputes its field', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        t: { type: 'string' },
        flag: { type: 'boolean' },
        x: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: './flag' },
          properties: {
            x: { type: 'string', controls: { derived: '../t' } },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      { t: 'T1', flag: true, x: '' },
      WriteOption.Overwrite,
    );
    const observed = [root.__childrenByName__?.x?.source];
    writeFieldNode(
      root.__childrenByName__!.x,
      'manual',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    observed.push(root.__childrenByName__?.x?.source);
    writeFieldNode(
      root.__childrenByName__!.flag,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    observed.push(root.__childrenByName__?.x?.source);
    writeFieldNode(
      root.__childrenByName__!.flag,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    observed.push(root.__childrenByName__?.x?.source);
    expect(observed).toEqual(['', 'manual', 'manual', 'T1']);
  });

  it('SETTLE-004 visited child keeps an unvisited host baseline', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        s: { type: 'string' },
        t: { type: 'string' },
        H: {
          type: 'object',
          controls: {
            fields: [{ targets: ['x'], controls: { derived: '../t' } }],
          },
          properties: {
            x: { type: 'string' },
            y: { type: 'string' },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { t: 'T1', s: 'a', H: { x: '', y: '' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.x,
      'manual',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.s,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.H.__childrenByName__!.y,
      'Y',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.H?.__childrenByName__?.x?.source).toBe(
      'manual',
    );
  });

  it('SETTLE-047 leaves an unrelated branch unread on a leaf input', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        left: {
          type: 'object',
          properties: {
            source: { type: 'string' },
            target: { type: 'string', controls: { derived: '../source' } },
          },
        },
        right: {
          type: 'object',
          properties: {
            value: { type: 'string' },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { left: { source: 'A' }, right: { value: 'R' } },
      WriteOption.Overwrite,
    );
    const right = root.__childrenByName__!.right;
    Object.defineProperty(right, 'children', {
      configurable: true,
      get: () => {
        throw new Error('unrelated branch traversed');
      },
    });
    writeFieldNode(
      root.__childrenByName__!.left.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.left?.__childrenByName__?.target?.source,
    ).toBe('B');
  });
});
