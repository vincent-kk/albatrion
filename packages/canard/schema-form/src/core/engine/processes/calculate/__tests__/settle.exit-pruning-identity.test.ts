import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { find } from '@/schema-form/core/engine/structures/record/navigation';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';
import {
  dispatchInsert,
  dispatchMount,
  dispatchRemove,
  dispatchSetValue,
  subscribeFieldNode,
} from '@/schema-form/core/engine/processes/dispatch';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';

/**
 * Object item whose `note` is gated by the given expression.
 * @param gate - `active` expression of `note`, relative to `note`
 * @returns Item declaration with `on` and the gated `note`
 */
const gatedItem = (gate: string): BlueprintSchema => ({
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    note: { type: 'string', controls: { active: gate } },
  },
});

/** Notes open only while the item at position 0 has `on === true`. */
const FIRST_ON = '../../0/on === true';

/**
 * Mount a tree and return the live node at a path.
 * @param schema - Authored root schema
 * @param value - Mounted value
 * @returns The root and a reader that fails on a missing live path
 */
const mount = (schema: BlueprintSchema, value: unknown) => {
  const { root } = createDispatchTree(schema);
  dispatchMount(root, value);
  const at = (path: string): DispatchTestNode => {
    const node = find(root, path);
    if (!node) throw new Error(`No live node at ${path}`);
    return node;
  };
  return { root, at };
};

/**
 * Record the path payloads one node receives.
 * @param node - Subscribed occurrence
 * @returns Live list of delivered `UpdatePath` payloads
 */
const pathDeliveries = (node: DispatchTestNode): unknown[] => {
  const deliveries: unknown[] = [];
  subscribeFieldNode(node, (event) => {
    if (event.type & FieldNodeEventType.UpdatePath)
      deliveries.push(event.payload?.[FieldNodeEventType.UpdatePath]);
  });
  return deliveries;
};

// filid:contract settle-exit-pruning-identity
describe('NODE-044 pending exits are pruned at perish by node identity', () => {
  it('detaches an exiting field moved by remove onto the perished item path', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: { rows: { type: 'array', items: gatedItem(FIRST_ON) } },
      },
      {
        rows: [
          { on: true, note: 'n0' },
          { on: false, note: 'n1' },
        ],
      },
    );
    const moved = at('/rows/1/note');
    const deliveries = pathDeliveries(moved);
    dispatchRemove(at('/rows'), 0);
    expect(root.__outputValue__).toEqual({ rows: [{ on: false }] });
    expect(moved.isDetached).toBe(true);
    expect(moved.isActive).toBe(false);
    expect(moved.path).toBe('/rows/0/note');
    expect(at('/rows/0').children).not.toContain(moved);
    expect(deliveries).toEqual([]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([
      { path: '/rows/0/note', value: 'n1' },
    ]);
  });

  it('detaches an exiting field moved onto the path of an item perished at the prefixItems boundary', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            prefixItems: [gatedItem(FIRST_ON)],
            items: gatedItem(FIRST_ON),
          },
        },
      },
      {
        rows: [
          { on: true, note: 'n0' },
          { on: false, note: 'n1' },
          { on: true, note: 'n2' },
        ],
      },
    );
    const perished = at('/rows/1/note');
    const moved = at('/rows/2/note');
    const deliveries = pathDeliveries(moved);
    dispatchRemove(at('/rows'), 0);
    expect(root.__outputValue__).toEqual({
      rows: [{ on: false }, { on: true }],
    });
    expect(perished.isDetached).toBe(true);
    expect(moved.isDetached).toBe(true);
    expect(moved.isActive).toBe(false);
    expect(moved.path).toBe('/rows/1/note');
    expect(deliveries).toEqual([]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([
      { path: '/rows/0/note', value: 'n1' },
      { path: '/rows/1/note', value: 'n2' },
    ]);
  });

  it('leaves a moved item without an exit live, with its path delivered', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: { rows: { type: 'array', items: gatedItem(FIRST_ON) } },
      },
      {
        rows: [
          { on: true, note: 'n0' },
          { on: true, note: 'n1' },
        ],
      },
    );
    const moved = at('/rows/1/note');
    const deliveries = pathDeliveries(moved);
    dispatchRemove(at('/rows'), 0);
    expect(root.__outputValue__).toEqual({
      rows: [{ on: true, note: 'n1' }],
    });
    expect(moved.isDetached).toBe(false);
    expect(moved.isActive).toBe(true);
    expect(find(root, '/rows/0/note')).toBe(moved);
    expect(deliveries).toEqual([
      { previous: '/rows/1/note', current: '/rows/0/note' },
    ]);
  });

  it('keeps a row the input gives against a rule of the same input, without its hidden source, and detaches both in a later one', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: {
          trim: {
            type: 'boolean',
            controls: {
              inject: (value: unknown) =>
                value === true ? { '/rows': [{ on: true, note: 'n0' }] } : {},
            },
          },
          rows: { type: 'array', items: gatedItem('../on === true') },
        },
      },
      {
        trim: false,
        rows: [
          { on: true, note: 'n0' },
          { on: true, note: 'n1' },
        ],
      },
    );
    const item = at('/rows/1');
    const note = at('/rows/1/note');
    const events: number[] = [];
    subscribeFieldNode(note, (event) => events.push(event.type));
    dispatchSetValue(
      root,
      {
        trim: true,
        rows: [
          { on: true, note: 'n0' },
          { on: false, note: 'n1' },
        ],
      },
      WriteOption.Overwrite,
    );
    // The new `on` of the row is protected, so the row stays. Its note is hidden, so the shorter array of the rule removes it.
    expect(root.__outputValue__).toEqual({
      trim: true,
      rows: [{ on: true, note: 'n0' }, { on: false }],
    });
    expect([item.isDetached, item.isActive]).toEqual([false, true]);
    expect([note.isDetached, note.isActive]).toEqual([true, false]);
    expect(events).toEqual([]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([]);

    dispatchSetValue(at('/rows/1/on'), true, WriteOption.Overwrite);
    const shown = at('/rows/1/note');
    expect(shown.source).toBeUndefined();
    dispatchSetValue(at('/trim'), false, WriteOption.Overwrite);
    dispatchSetValue(at('/trim'), true, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({
      trim: true,
      rows: [{ on: true, note: 'n0' }],
    });
    expect([item.isDetached, item.isActive]).toEqual([true, false]);
    expect([shown.isDetached, shown.isActive]).toEqual([true, false]);
  });

  it('detaches every exiting field that insert moves up, as before', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: { rows: { type: 'array', items: gatedItem(FIRST_ON) } },
      },
      {
        rows: [
          { on: true, note: 'n0' },
          { on: true, note: 'n1' },
        ],
      },
    );
    const first = at('/rows/0/note');
    const second = at('/rows/1/note');
    const deliveries = [pathDeliveries(first), pathDeliveries(second)];
    dispatchInsert(at('/rows'), 0, { on: false, note: 'x' });
    expect(root.__outputValue__).toEqual({
      rows: [{ on: false }, { on: true }, { on: true }],
    });
    expect([first.path, second.path]).toEqual(['/rows/1/note', '/rows/2/note']);
    expect([first.isDetached, second.isDetached]).toEqual([true, true]);
    expect([first.isActive, second.isActive]).toEqual([false, false]);
    expect(deliveries).toEqual([[], []]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([
      { path: '/rows/0/note', value: 'x' },
      { path: '/rows/1/note', value: 'n0' },
      { path: '/rows/2/note', value: 'n1' },
    ]);
  });

  it('detaches exits moved up by insert while a prefixItems item perishes in the same commit', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            prefixItems: [gatedItem(FIRST_ON)],
            items: gatedItem(FIRST_ON),
          },
        },
      },
      {
        rows: [
          { on: true, note: 'n0' },
          { on: true, note: 'n1' },
          { on: true, note: 'n2' },
        ],
      },
    );
    const notes = ['/rows/0/note', '/rows/1/note', '/rows/2/note'].map(at);
    const deliveries = notes.map(pathDeliveries);
    dispatchInsert(at('/rows'), 0, { on: false, note: 'x' });
    expect(root.__outputValue__).toEqual({
      rows: [{ on: false }, { on: true }, { on: true }, { on: true }],
    });
    expect(notes.map((note) => note.path)).toEqual([
      '/rows/0/note',
      '/rows/2/note',
      '/rows/3/note',
    ]);
    expect(notes.map((note) => note.isDetached)).toEqual([true, true, true]);
    expect(notes.map((note) => note.isActive)).toEqual([false, false, false]);
    expect(deliveries).toEqual([[], [], []]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([
      { path: '/rows/0/note', value: 'x' },
      { path: '/rows/1/note', value: 'n0' },
      { path: '/rows/2/note', value: 'n1' },
      { path: '/rows/3/note', value: 'n2' },
    ]);
  });

  it('detaches a nested exiting field when an outer remove moves its row onto the perished row path', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                on: { type: 'boolean' },
                cells: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      note: {
                        type: 'string',
                        controls: { active: '../../../../0/on === true' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      {
        rows: [
          { on: true, cells: [{ note: 'a' }] },
          { on: false, cells: [{ note: 'b' }] },
        ],
      },
    );
    const cell = at('/rows/1/cells/0');
    const note = at('/rows/1/cells/0/note');
    const cellDeliveries = pathDeliveries(cell);
    const noteDeliveries = pathDeliveries(note);
    dispatchRemove(at('/rows'), 0);
    expect(root.__outputValue__).toEqual({
      rows: [{ on: false, cells: [{}] }],
    });
    expect(note.isDetached).toBe(true);
    expect(note.isActive).toBe(false);
    expect(noteDeliveries).toEqual([]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([
      { path: '/rows/0/cells/0/note', value: 'b' },
    ]);
    expect(cell.isDetached).toBe(false);
    expect(cellDeliveries).toEqual([
      { previous: '/rows/1/cells/0', current: '/rows/0/cells/0' },
    ]);
  });

  it('detaches an exiting field when an inner remove moves it onto the perished cell path', () => {
    const { root, at } = mount(
      {
        type: 'object',
        properties: {
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                cells: { type: 'array', items: gatedItem(FIRST_ON) },
              },
            },
          },
        },
      },
      {
        rows: [
          {
            cells: [
              { on: true, note: 'a' },
              { on: false, note: 'b' },
            ],
          },
        ],
      },
    );
    const moved = at('/rows/0/cells/1/note');
    const deliveries = pathDeliveries(moved);
    dispatchRemove(at('/rows/0/cells'), 0);
    expect(root.__outputValue__).toEqual({
      rows: [{ cells: [{ on: false }] }],
    });
    expect(moved.isDetached).toBe(true);
    expect(moved.isActive).toBe(false);
    expect(deliveries).toEqual([]);
    expect(Reflect.get(root, 'inactiveValues')).toEqual([
      { path: '/rows/0/cells/0/note', value: 'b' },
    ]);
  });
});
