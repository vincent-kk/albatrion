import { afterEach, expect, it, vi } from 'vitest';

import { hasOwnProperty } from '@winglet/common-utils/lib';

import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import { engineModes } from '../../__tests__/fixtures/engineModes';
import { settleFieldNodeMount } from '../entries';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

const selectionMode = engineModes.gateSelection;
afterEach(() => {
  vi.restoreAllMocks();
  engineModes.setMode('gateSelection', selectionMode);
});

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
