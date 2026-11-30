import { writeSettlementFixture as writeFieldNode } from './fixtures/writeSettlementFixture';
import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import {
  settleFieldNodeMount as loadFieldNodeAtMount,
} from '../entries';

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
    expect(
      [...(root.runtime.committedRuleValues?.keys() ?? [])].some((key) =>
        key.startsWith('["/group/target",'),
      ),
    ).toBe(false);

    writeFieldNode(
      root.__childrenByName__!.present,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.settlementTrace?.rounds.flat()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'derived',
          sourcePath: '/group/target',
          targetPath: '/group/target',
          result: 'applied',
        }),
      ]),
    );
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
    expect(
      [...(root.runtime.committedRuleValues?.keys() ?? [])].some((key) =>
        key.startsWith('["/group/target",'),
      ),
    ).toBe(true);

    writeFieldNode(
      root.__childrenByName__!.present,
      false,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      [...(root.runtime.committedRuleValues?.keys() ?? [])].some((key) =>
        key.startsWith('["/group/target",'),
      ),
    ).toBe(false);

    writeFieldNode(
      root.__childrenByName__!.present,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.runtime.settlementTrace?.rounds.flat()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'resetInteraction',
          sourcePath: '/group/target',
          targetPath: '/group/target',
          result: 'applied',
        }),
      ]),
    );
  });
});
