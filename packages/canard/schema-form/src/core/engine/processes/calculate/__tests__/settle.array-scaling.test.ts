import { describe, expect, it } from 'vitest';

import { isTestFieldNode } from '@/schema-form/core/__tests__/fixtures/testFieldNode';
import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';

const schema = {
  type: 'array' as const,
  items: {
    type: 'object' as const,
    properties: { key: { type: 'number' as const } },
  },
};
const items = (count: number, key: number) =>
  Array.from({ length: count }, () => ({ key }));
const gatedRows = (count: number) => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      flag: { type: 'boolean' },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            child: { type: 'string', controls: { active: '#/flag' } },
          },
        },
      },
    },
  });
  if (!isTestFieldNode(root)) throw new Error('Expected a runtime FieldNode');
  root.setValue({
    flag: true,
    rows: Array.from({ length: count }, (_, index) => ({
      child: '' + index,
    })),
  });
  return { root, runtime: root.runtime };
};

// filid:contract settle-array-scaling
describe('44C-01 array settlement scaling', () => {
  it('51C-01 18C-15 SETTLE-045 reads entered cousins and completed dependencies in each sweep', () => {
    const observations: unknown[] = [];
    const { root } = createTestTree({
      type: 'object',
      properties: {
        first: {
          type: 'object',
          controls: { active: 'true' },
          properties: { value: { type: 'string' } },
        },
        current: {
          type: 'object',
          controls: { active: 'true' },
          properties: {
            value: { type: 'string' },
            primer: {
              type: 'string',
              controls: {
                active: '(../).value === "in-progress"',
              },
            },
            reader: {
              type: 'string',
              controls: {
                active: '(@).observe((#)) && (#)?.first?.value === "entered"',
              },
            },
          },
        },
      },
    });
    root.runtime.context = {
      observe: (value: unknown) => {
        observations.push(value);
        return true;
      },
    };
    writeSettlementFixture(
      root,
      {
        first: { value: 'entered' },
        current: { value: 'in-progress', primer: 'ready', reader: 'visible' },
      },
      FieldNodeWriteKind.CallerReplace,
      WriteOption.Overwrite,
    );
    const settled = {
      first: { value: 'entered' },
      current: { value: 'in-progress', primer: 'ready', reader: 'visible' },
    };
    expect(observations).toEqual([
      {
        first: settled.first,
        current: { value: 'in-progress', primer: 'ready' },
      },
      settled,
    ]);
    expect(root.__outputValue__).toEqual(settled);
    expect(root.runtime.diagnostics.status).toBe('stable');
  });

  it('48C-01 retains mass exit and re-entry values and inactive sources', () => {
    for (const count of [1, 7, 13]) {
      const { root } = gatedRows(count);
      const rows = Array.from({ length: count }, (_, index) => ({
        child: '' + index,
      }));
      const inactive = Array.from({ length: count }, (_, index) => ({
        path: `/rows/${index}/child`,
        value: '' + index,
      }));
      for (const flag of [false, true, false]) {
        root.find('/flag')!.setValue(flag);
        expect(root.value).toEqual({
          flag,
          rows: flag ? rows : Array.from({ length: count }, () => ({})),
        });
        expect(root.inactiveValues).toEqual(flag ? [] : inactive);
      }
    }
  });

  it('48C-01 retains sibling latent descendants added after an index read', () => {
    const group = {
      type: 'object' as const,
      controls: { active: '#/f2', unsetOnInactive: true },
      properties: {
        m: {
          type: 'object' as const,
          controls: { unsetOnInactive: false },
          properties: {
            x1: { type: 'string' as const, controls: { active: '#/f1' } },
          },
        },
      },
    };
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        f1: { type: 'boolean' },
        f2: { type: 'boolean' },
        xa: group,
        xb: group,
      },
    });
    root.setValue({
      f1: true,
      f2: true,
      xa: { m: { x1: 'A', extra: 'a' } },
      xb: { m: { x1: 'B', extra: 'b' } },
    });
    root.find('/f1')!.setValue(false);
    root.find('/f2')!.setValue(false);
    expect(root.inactiveValues).toEqual(
      expect.arrayContaining([
        { path: '/xa/m/x1', value: 'A' },
        { path: '/xb/m/x1', value: 'B' },
      ]),
    );
  });

  it('NODE-026 preserves untouched emitted items after one changed keystroke', () => {
    const { root } = makeFieldNodeTree(schema);
    root.setValue(items(3, 0));
    const before = root.value as { key: number }[];
    root.find('/1/key')!.setValue(1);
    const after = root.value as { key: number }[];
    expect(after).not.toBe(before);
    expect(after).toEqual([{ key: 0 }, { key: 1 }, { key: 0 }]);
    expect(after[0]).toBe(before[0]);
    expect(after[2]).toBe(before[2]);
  });

  it('SETTLE-042 retains the root array on a same-value keystroke', () => {
    const { root } = makeFieldNodeTree(schema);
    root.setValue(items(3, 0));
    const before = root.value;
    root.find('/1/key')!.setValue(0);
    expect(root.value).toBe(before);
  });
});
