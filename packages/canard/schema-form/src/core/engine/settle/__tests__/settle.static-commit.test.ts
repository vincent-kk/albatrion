import { afterEach, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../__tests__/fixtures/createTestTree';
import { FieldNodeEventType } from '../../record';
import { FieldNodeWriteKind, WriteOption } from '../../types/value';
import * as declarationKeys from '../../utils/controls/getCommittedDeclarationKey';
import { dispatchMount, dispatchSetValue } from '../../write';
import { settleFieldNodeMount } from '../entries';
import { loadFieldNodeAtMount } from '../loadFieldNodeAtMount/loadFieldNodeAtMount';
import { markCommitDeliveries } from '../utils/commit/markCommitDeliveries';
import * as requiredChildren from '../utils/commit/utils/getRequiredChildren';
import { getControlLayers } from '../utils/controls/getControlLayers';
import { getSettlementScratch } from '../utils/scratch/getSettlementScratch';
import { releaseSettlementScratch } from '../utils/scratch/releaseSettlementScratch';
import { createSettlementContext } from '../utils/settlement/createSettlementContext';
import { readDefault } from '../utils/transition/readDefault';
import { countOperationVisits } from './fixtures/countOperationVisits';
import { writeSettlementFixture } from './fixtures/writeSettlementFixture';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-b9-static-commit
it('counts source reads, record visits and retained required flags without path-key lookup', () => {
  const { root } = createDispatchTree({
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
    oneOf: ['a', 'b'].map((type) => ({
      controls: { active: `./type === "${type}"` },
      properties: { x: { type: 'string', default: type } },
    })),
  });
  dispatchMount(root, {});
  dispatchSetValue(root.__childrenByName__!.type, 'b');
  let requiredReads = 0;
  for (let index = 0; index < 1000; index++) {
    const child = root.__childrenByName__![`pad_${index}`];
    let required = child.isRequired;
    Object.defineProperty(child, 'required', {
      configurable: true,
      enumerable: true,
      get() {
        requiredReads++;
        return required;
      },
      set(value: boolean) {
        required = value;
      },
    });
  }
  const keys = vi.spyOn(declarationKeys, 'getCommittedDeclarationKey');
  const visits = countOperationVisits(() =>
    dispatchSetValue(root.__childrenByName__!.type, 'a'),
  );
  expect(visits).toEqual({ sourceReads: 3009, recordVisits: 1003 });
  expect(requiredReads).toBe(0);
  expect(keys).not.toHaveBeenCalled();
}, 120_000);

it('reads static control and default declarations without a committed-key lookup', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: {
      kind: { type: 'boolean', default: false },
      fixed: { type: 'number', default: 7, controls: { readOnly: '../kind' } },
    },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { x: { type: 'string' } },
    })),
  });
  dispatchMount(root, {});
  dispatchSetValue(root.__childrenByName__!.kind, true);
  const get = vi.spyOn(declarationKeys, 'getCommittedDeclarationKey');
  const fixed = root.__childrenByName__!.fixed;
  expect(getControlLayers(fixed, new Map()).length).toBeGreaterThan(0);
  expect(readDefault(fixed, new Map())).toBe(7);
  expect(get).not.toHaveBeenCalled();
});

it('updates existing required flags when branch required identities differ', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { shared: { type: 'string' } },
      required: kind ? ['shared'] : [],
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  const shared = root.__childrenByName__!.shared;
  expect(shared.isRequired).toBe(false);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__!.shared).toBe(shared);
  expect(shared.isRequired).toBe(true);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(shared.isRequired).toBe(false);
});

it('sets required on newly entering children when the required array is retained', () => {
  const { root } = createTestTree({
    type: 'object',
    required: ['a', 'b'],
    properties: { kind: { type: 'boolean', default: false } },
    oneOf: [false, true].map((kind) => ({
      controls: { active: `./kind === ${kind}` },
      properties: { [kind ? 'b' : 'a']: { type: 'string' } },
    })),
  });
  settleFieldNodeMount(root, {}, WriteOption.Overwrite);
  expect(root.__childrenByName__!.a.isRequired).toBe(true);
  writeSettlementFixture(
    root.__childrenByName__!.kind,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__childrenByName__!.b.isRequired).toBe(true);
});

it('passes only each host own entering children to the required subset', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      left: { type: 'object', properties: { a: { type: 'string' } } },
      right: { type: 'object', properties: { b: { type: 'string' } } },
    },
  });
  loadFieldNodeAtMount(root, { left: {}, right: {} }, WriteOption.Overwrite);
  const { left, right } = root.__childrenByName__!;
  const scratch = getSettlementScratch(root.runtime);
  const context = createSettlementContext(
    root,
    FieldNodeWriteKind.CallerReplace,
    0,
    scratch,
  );
  context.changedNodes.add(left).add(right);
  context.enteredNodes
    .add(left.__childrenByName__!.a)
    .add(right.__childrenByName__!.b);
  left.__deliveryChanges__ |= FieldNodeEventType.UpdateChildren;
  right.__deliveryChanges__ |= FieldNodeEventType.UpdateChildren;
  const subsets = vi.spyOn(requiredChildren, 'getRequiredChildren');
  try {
    markCommitDeliveries(context);
    expect(subsets.mock.calls.find(([host]) => host === left)?.[1]).toEqual([
      left.__childrenByName__!.a,
    ]);
    expect(subsets.mock.calls.find(([host]) => host === right)?.[1]).toEqual([
      right.__childrenByName__!.b,
    ]);
  } finally {
    releaseSettlementScratch(scratch);
  }
});

it('orders entering required children by canonical integer keys then stable insertion', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: {
      b: { type: 'string' },
      '10': { type: 'string' },
      '2': { type: 'string' },
      '01': { type: 'string' },
      '4294967295': { type: 'string' },
    },
  });
  loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
  const entering = ['b', '10', '2', '01', '4294967295'].map(
    (name) => root.__childrenByName__![name],
  );
  expect(
    requiredChildren
      .getRequiredChildren(root, entering)
      .map((child) => child.name),
  ).toEqual(['2', '10', 'b', '01', '4294967295']);
});
