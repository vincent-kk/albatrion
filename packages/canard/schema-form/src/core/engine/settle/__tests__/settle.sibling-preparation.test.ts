import { afterEach, expect, it, vi } from 'vitest';

import { hasOwnProperty } from '@winglet/common-utils/lib';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { getHostDerived } from '../../utils/cache/derivedRecords';
import { engineModes } from '../../utils/cache/engineModes';
import { settleFieldNodeMount } from '../entries';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import * as reuser from '../utils/compute/childSelection/utils/createStaticEntryReuser';
import * as childLists from '../utils/structure/isSameChildList';
import { writeFieldNode } from '../utils/write/writeFieldNode';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

const selectionMode = engineModes.gateSelection;
afterEach(() => {
  vi.restoreAllMocks();
  engineModes.setMode('gateSelection', selectionMode);
});

// filid:contract settle-b9-sibling-preparation
it.each(['table', 'verify'] as const)(
  'reuses static siblings and the unchanged child shape without full-list work (%s)',
  (mode) => {
    engineModes.setMode('gateSelection', mode);
    const { root } = createTestTree({
      type: 'object',
      properties: {
        type: { type: 'string', default: 'a' },
        ...Object.fromEntries(
          Array.from({ length: 1000 }, (_, index) => [
            `pad_${index}`,
            { type: 'number', default: index },
          ]),
        ),
      },
      oneOf: ['a', 'b'].map((value) => ({
        controls: { active: `./type === "${value}"` },
        properties: {
          x: { type: 'string', default: value },
          y: { type: 'string', default: value },
        },
      })),
    });
    loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
    writeFieldNode(
      root.__childrenByName__!.type,
      'b',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    expect(
      getHostDerived(root.blueprintNode).directChildSelectionPlan,
    ).toBeNull();
    const childrenByName = root.__childrenByName__!;
    const children = root.children;
    const names = Object.keys(childrenByName);
    const original = reuser.createStaticEntryReuser;
    let callbacks = 0;
    vi.spyOn(reuser, 'createStaticEntryReuser').mockImplementation(
      (...args) => {
        const reuse = original(...args);
        return reuse
          ? (entry) => {
              callbacks++;
              return reuse(entry);
            }
          : undefined;
      },
    );
    const comparisons = vi.spyOn(childLists, 'isSameChildList');
    const copies = vi.spyOn(Object, 'assign');
    const values = Object.values;
    let fullEnumerations = 0;
    vi.spyOn(Object, 'values').mockImplementation((object) => {
      if (object === root.__childrenByName__) fullEnumerations++;
      return values(object);
    });
    writeFieldNode(
      root.__childrenByName__!.type,
      'a',
      FieldNodeWriteKind.Input,
      WriteOption.Overwrite,
    );
    const work = {
      callbacks,
      comparisons: comparisons.mock.calls.length,
      copies: copies.mock.calls.filter(
        ([target]) => Object.getPrototypeOf(target) === null,
      ).length,
      fullEnumerations,
    };
    vi.restoreAllMocks();
    expect(work).toEqual({
      callbacks: 0,
      comparisons: 0,
      copies: 0,
      fullEnumerations: 0,
    });
    expect(root.__childrenByName__).toBe(childrenByName);
    expect(root.children).toBe(children);
    expect(Object.keys(childrenByName)).toEqual(names);
    expect(root.__value__).toMatchObject({
      type: 'a',
      x: 'a',
      y: 'a',
      pad_999: 999,
    });
  },
);

it('publishes ordinary shapes in numeric-key order with reserved static names', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: JSON.parse(
      '{"kind":{"type":"boolean","default":false},"2":{"type":"number","default":2},"__proto__":{"type":"string","default":"opaque"}}',
    ),
    oneOf: [
      {
        controls: { active: './kind === false' },
        properties: { '1': { type: 'number', default: 1 } },
      },
      {
        controls: { active: './kind === true' },
        properties: { '3': { type: 'number', default: 3 } },
      },
    ],
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  const childrenByName = root.__childrenByName__!;
  const names = Object.keys(childrenByName);
  const children = [...root.children!];
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(Object.keys(root.__childrenByName__!)).toEqual([
    '1',
    '2',
    'kind',
    '__proto__',
  ]);
  expect(root.children!.map((child) => child.name)).toEqual([
    '1',
    '2',
    'kind',
    '__proto__',
  ]);
  expect(hasOwnProperty(root.__childrenByName__!, '__proto__')).toBe(true);
  expect(Object.getPrototypeOf(root.__childrenByName__)).toBeNull();
  expect(Object.keys(childrenByName)).toEqual(names);
  expect(children).not.toEqual(root.children);
});
