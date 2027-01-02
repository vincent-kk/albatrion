import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

/** Live tree root created by the shared settle fixture. */
type TestRoot = ReturnType<typeof createTestTree>['root'];

/**
 * Build a root whose `/list` fragment is gated by `/flag`.
 * @param list - Array keywords authored on the list itself
 * @param fragment - Item keywords and extra controls authored on the gated fragment
 * @returns Schema with one gated `allOf` fragment on the array host
 */
const gatedList = (
  list: Record<string, unknown>,
  fragment: Record<string, unknown> & { controls?: Record<string, unknown> },
): BlueprintSchema => ({
  type: 'object',
  properties: {
    flag: { type: 'boolean' },
    list: {
      type: 'array',
      ...list,
      allOf: [
        {
          ...fragment,
          controls: { active: '../flag', ...fragment.controls },
        },
      ],
    },
  },
});

/**
 * Read the three local state keys of a live array item.
 * @param root - Settled tree root
 * @param path - Item names under `/list`, outermost first
 * @returns `[readOnly, disabled, visible]` of the addressed item
 */
const stateKeys = (root: TestRoot, ...path: number[]) => {
  let node: TestRoot | undefined = root.__childrenByName__!.list;
  for (const index of path) node = node?.__childrenByName__?.[index];
  return [node?.isReadOnly, node?.isDisabled, node?.isVisible];
};

/**
 * Read the latent source value kept for one exited string item.
 * @param root - Settled tree root
 * @param index - Item index under `/list`
 * @returns The kept source value, or `undefined` when it was cleared
 */
const latentItem = (root: TestRoot, index: number) =>
  readRetainedSlotSource(root, '/list/' + index, 'string');

/**
 * Turn `/flag` off with an input write.
 * @param root - Settled tree root whose `/flag` gates the fragment
 */
const turnOff = (root: TestRoot) =>
  writeFieldNode(
    root.__childrenByName__!.flag,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );

/** Fragment state keys that differ from every item's initial keys. */
const LOCKED = { readOnly: true, disabled: true, visible: false };

// CONTROLS-077: a fragment controls the list. Row rules belong on its item declarations.
// filid:contract settle-item-fragment-layer
describe('array item fragment layer', () => {
  it('CONTROLS-077 items fragment state keys follow the fragment on and off', () => {
    const { root } = createTestTree(
      gatedList(
        { items: { type: 'string' } },
        { items: { type: 'string', controls: LOCKED } },
      ),
    );
    loadFieldNodeAtMount(
      root,
      { flag: true, list: ['a', 'b'] },
    );
    expect([stateKeys(root, 0), stateKeys(root, 1)]).toEqual([
      [true, true, false],
      [true, true, false],
    ]);
    turnOff(root);
    expect([stateKeys(root, 0), stateKeys(root, 1)]).toEqual([
      [false, false, true],
      [false, false, true],
    ]);
  });

  it('CONTROLS-077 an active fragment supplies a default on the list alone', () => {
    const schema = gatedList(
      { items: { type: 'string' } },
      { controls: { default: 'd' }, items: { type: 'string' } },
    );
    const on = createTestTree(schema).root;
    loadFieldNodeAtMount(
      on,
      { flag: true, list: [undefined, undefined] },
    );
    const off = createTestTree(schema).root;
    loadFieldNodeAtMount(
      off,
      { flag: false, list: [undefined, undefined] },
    );
    expect(on.__childrenByName__!.list!.__schema__.schema).toHaveProperty('controls.default', 'd');
    expect(off.__childrenByName__!.list!.__schema__.schema).not.toHaveProperty('controls.default');
    expect(
      [on, off].map((root) =>
        [0, 1].map(
          (index) =>
            root.__childrenByName__!.list!.__childrenByName__![index]?.source,
        ),
      ),
    ).toEqual([
      [undefined, undefined],
      [undefined, undefined],
    ]);
  });

  it('CONTROLS-077 items.controls.default fills each row only while the fragment applies', () => {
    const schema = gatedList(
      { items: { type: 'string' } },
      { items: { type: 'string', controls: { default: 'd' } } },
    );
    const sources = [true, false].map((flag) => {
      const { root } = createTestTree(schema);
      loadFieldNodeAtMount(root, { flag, list: [undefined, undefined] });
      const rows = root.__childrenByName__!.list!.__childrenByName__!;
      return [rows[0].source, rows[1].source];
    });
    expect(sources).toEqual([['d', 'd'], [undefined, undefined]]);
  });

  it('WRITE-032 items fragment keeps its items when it turns off', () => {
    const { root } = createTestTree(
      gatedList(
        {},
        { items: { type: 'string' } },
      ),
    );
    loadFieldNodeAtMount(
      root,
      { flag: true, list: ['a', 'b'] },
    );
    turnOff(root);
    expect([latentItem(root, 0), latentItem(root, 1)]).toEqual(['a', 'b']);
  });

  it('CONTROLS-077 additionalItems fragment reaches every tail item', () => {
    const tail = {
      items: [{ type: 'string' }],
      additionalItems: { type: 'string' },
    };
    const { root } = createTestTree(
      gatedList(tail, {
        items: [{ type: 'string', controls: LOCKED }],
        additionalItems: { type: 'string', controls: LOCKED },
      }),
    );
    loadFieldNodeAtMount(
      root,
      { flag: true, list: ['a', 'b', 'c'] },
    );
    expect([0, 1, 2].map((index) => stateKeys(root, index))).toEqual([
      [true, true, false],
      [true, true, false],
      [true, true, false],
    ]);
    turnOff(root);
    expect([1, 2].map((index) => stateKeys(root, index))).toEqual([
      [false, false, true],
      [false, false, true],
    ]);
  });

  it('CONTROLS-077 prefixItems and items of one fragment reach tuple and rest items alike', () => {
    const tuple = {
      prefixItems: [{ type: 'string' }],
      items: { type: 'string' },
    };
    const { root } = createTestTree(
      gatedList(tuple, {
        prefixItems: [{ type: 'string', controls: { ...LOCKED, default: 'd' } }],
        items: { type: 'string', controls: { ...LOCKED, default: 'd' } },
      }),
    );
    loadFieldNodeAtMount(
      root,
      { flag: true, list: [undefined, undefined] },
    );
    expect(
      [0, 1].map((index) => [
        root.__childrenByName__!.list!.__childrenByName__![index]?.source,
        ...stateKeys(root, index),
      ]),
    ).toEqual([
      ['d', true, true, false],
      ['d', true, true, false],
    ]);
  });

  it('CONTROLS-077 nested array fragments reach only their own direct items', () => {
    const inner = { type: 'array', items: { type: 'string' } };
    const { root } = createTestTree({
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            ...inner,
            allOf: [
              { items: { type: 'string', controls: { disabled: true } } },
            ],
          },
          allOf: [{ items: { ...inner, controls: { readOnly: true } } }],
        },
      },
    });
    loadFieldNodeAtMount(
      root,
      { list: [['a', 'b'], ['c']] },
    );
    expect([
      stateKeys(root, 0),
      stateKeys(root, 1),
      stateKeys(root, 0, 0),
      stateKeys(root, 0, 1),
      stateKeys(root, 1, 0),
    ]).toEqual([
      [true, false, true],
      [true, false, true],
      [false, true, true],
      [false, true, true],
      [false, true, true],
    ]);
  });
});
