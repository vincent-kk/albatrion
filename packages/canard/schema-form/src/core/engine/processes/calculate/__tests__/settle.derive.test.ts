import { describe, expect, it } from 'vitest';

import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { setTestInteractionState } from './fixtures/setTestInteractionState';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-derive
describe('settle derivation', () => {
  it('SETTLE-046 load fires derived from the loaded source', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    });
    loadFieldNodeAtMount(root, { source: 'A' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.target?.source).toBe('A');
  });

  it('SETTLE-048 no fire lets a caller value survive the same source', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    });
    loadFieldNodeAtMount(root, { source: 'A' }, WriteOption.Overwrite);
    writeFieldNode(
      root.__childrenByName__!.target,
      'manual',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    writeFieldNode(
      root,
      { source: 'A', target: 'manual' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('manual');
    writeFieldNode(
      root.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('B');
  });

  it('SETTLE-004 edge consumed does not reevaluate one source edge after its own write', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'number' },
        target: { type: 'number', controls: { derived: '../source + 1' } },
      },
    });
    loadFieldNodeAtMount(root, { source: 1 }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.target?.source).toBe(2);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('WRITE-015 suppress derive consumes the load edge without an automatic write', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        target: { type: 'string', controls: { derived: '../source' } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { source: 'A', target: 'manual' },
      WriteOption.DisableAutomaticWrites,
    );
    expect(root.__childrenByName__?.target?.source).toBe('manual');
    writeFieldNode(
      root,
      { source: 'A', target: 'manual' },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('manual');
    writeFieldNode(
      root.__childrenByName__!['source'],
      'B',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(root.__childrenByName__?.target?.source).toBe('B');
  });

  it('SETTLE-006 resetInteraction clears flags on a false to true edge', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        target: { type: 'string', controls: { resetInteraction: '../clear' } },
      },
    });
    loadFieldNodeAtMount(
      root,
      { clear: false, target: 'X' },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.target;
    setTestInteractionState(target, {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    });
    const revision =
      target.__revisionLedger__[FieldNodeEventType.UpdateState] ?? 0;
    writeFieldNode(
      root.__childrenByName__!.clear,
      true,
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(target.__state__[FieldNodeState.Edited]).toBe(false);
    expect(target.__state__[FieldNodeState.Touched]).toBe(false);
    expect(
      target.__revisionLedger__[FieldNodeEventType.UpdateState],
    ).toBeGreaterThan(revision);
    expect(target.source).toBe('X');
  });

  it('28C-04 suppressed resetInteraction still clears flags on a load', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        clear: { type: 'boolean' },
        target: {
          type: 'string',
          controls: {
            derived: '../clear ? "derived" : undefined',
            resetInteraction: '../clear',
          },
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { clear: false, target: 'before' },
      WriteOption.Overwrite,
    );
    const target = root.__childrenByName__!.target;
    setTestInteractionState(target, {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    });
    writeFieldNode(
      root,
      { clear: true, target: 'manual' },
      FieldNodeWriteKind.Load,
      WriteOption.DisableAutomaticWrites,
    );
    expect(root.__childrenByName__?.target?.source).toBe('manual');
    expect(
      root.__childrenByName__?.target?.__state__[FieldNodeState.Edited],
    ).toBe(false);
    expect(
      root.__childrenByName__?.target?.__state__[FieldNodeState.Touched],
    ).toBe(false);
  });

  it('TEST-069 supplied load values hold a derived cycle stable', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        left: { type: 'number', controls: { derived: '../right + 1' } },
        right: { type: 'number', controls: { derived: '../left + 1' } },
      },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { left: 0, right: 0 }, WriteOption.Overwrite),
    ).not.toThrow();
    expect(root.__outputValue__).toEqual({ left: 0, right: 0 });
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('CONTROLS-073 fields layer derives each named child from its parent host', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['target'], controls: { derived: './source' } }],
      },
      properties: {
        source: { type: 'string' },
        target: { type: 'string' },
      },
    });
    loadFieldNodeAtMount(root, { source: 'A' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.target?.source).toBe('A');
  });

  it('CONTROLS-077 fragment derived uses the fragment host for each direct child', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
      },
      allOf: [
        {
          controls: { derived: './source' },
          properties: {
            target: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(root, { source: 'A' }, WriteOption.Overwrite);
    expect(root.__childrenByName__?.target?.source).toBe('A');
  });
});
