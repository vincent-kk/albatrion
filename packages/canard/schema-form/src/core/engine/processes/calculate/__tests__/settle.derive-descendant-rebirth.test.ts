import { describe, expect, it } from 'vitest';

import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';

describe('settle descendant rebirth regression', () => {
  it('WRITE-029 rebirth of exited descendants starts derived from no previous value', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        present: { type: 'boolean' },
        source: { type: 'string' },
        group: {
          type: 'object',
          controls: { active: '../present' },
          properties: {
            target: { type: 'string', controls: { derived: '#/source' } },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { present: true, source: 'A', group: { target: 'manual' } },
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.target?.source,
    ).toBe('manual');

    writeFieldNode(
      root.__childrenByName__!.present,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.group).toBeUndefined();

    writeFieldNode(
      root.__childrenByName__!.present,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      root.__childrenByName__?.group?.__childrenByName__?.target?.source,
    ).toBe('A');
  });

  it('WRITE-029 resetInteraction on a reborn descendant starts with no baseline', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        present: { type: 'boolean' },
        group: {
          type: 'object',
          controls: { active: '../present' },
          properties: {
            target: { type: 'string', controls: { resetInteraction: 'true' } },
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { present: true, group: { target: 'A' } },
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root.__childrenByName__!.present,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );

    writeFieldNode(
      root.__childrenByName__!.present,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const reborn = root.__childrenByName__!.group!.__childrenByName__!.target;
    expect(reborn.__state__[FieldNodeState.Edited]).toBe(false);
    expect(reborn.__state__[FieldNodeState.Touched]).toBe(false);
  });
});
