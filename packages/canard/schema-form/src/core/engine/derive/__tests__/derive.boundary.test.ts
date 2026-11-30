import { describe, expect, it } from 'vitest';

import { createTestTree } from '@/schema-form/core/engine/__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '@/schema-form/core/engine/settle';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/types/value';

import { writeSettlementFixture as writeFieldNode } from '../../settle/__tests__/fixtures/writeSettlementFixture';

describe('derive expression failures', () => {
  it('ERROR-122 throwing derived leaves fills and later derive rounds running', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string', default: 'fill-a' },
        source: { type: 'string' },
        d: { type: 'string', controls: { derived: '../source' } },
        e: { type: 'string', controls: { derived: '../d' } },
        bad: {
          type: 'string',
          controls: {
            derived: '(() => { throw new Error("bad derive") })()',
          },
        },
      },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { source: 'D' }, WriteOption.Overwrite),
    ).toThrow('Derive expression failed');
    expect(root.__childrenByName__?.a?.source).toBe('fill-a');
    expect(root.__childrenByName__?.d?.source).toBe('D');
    expect(root.__childrenByName__?.e?.source).toBe('D');
    expect(root.runtime.diagnostics.cause).toBe('expression');
  });

  it('ERROR-122 missing dynamic injectTo target leaves unrelated fill running', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        a: { type: 'string', default: 'fill-a' },
        trigger: {
          type: 'string',
          controls: {
            injectTo: () => ({ '../missing': 'X' }),
          },
        },
      },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { trigger: 'go' }, WriteOption.Overwrite),
    ).toThrow('Injection target missing');
    expect(root.__childrenByName__?.a?.source).toBe('fill-a');
    expect(root.runtime.diagnostics.cause).toBe('injectTarget');
  });

  it('ERROR-122 commits caller input and degrades after a derived throw', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        target: {
          type: 'string',
          controls: {
            derived: '(() => { throw new Error("boom") })()',
          },
        },
      },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { target: 'X' }, WriteOption.Overwrite),
    ).toThrow('Derive expression failed');
    expect(root.__childrenByName__?.target?.source).toBe('X');
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
      commit: 1,
    });
    expect(() =>
      writeFieldNode(
        root.__childrenByName__!.target,
        'X',
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).not.toThrow();
  });

  it('ERROR-195 classifies an invalid derived virtual write the same way', () => {
    const { root } = createTestTree({
      type: 'object',
      controls: {
        fields: [{ targets: ['v'], controls: { derived: './source' } }],
      },
      properties: { source: { type: 'string' }, real: { type: 'string' } },
      options: { virtual: { v: { fields: ['real'] } } },
    });
    expect(() =>
      loadFieldNodeAtMount(root, { source: 'A' }, WriteOption.Overwrite),
    ).toThrow();
    expect(root.runtime.diagnostics.cause).toBe('writeShape');
    expect(root.__childrenByName__?.['source']?.source).toBe('A');
  });
});
