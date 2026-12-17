import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** A tuple with two fixed places and no declared tail. */
const tuple: BlueprintSchema = {
  type: 'array',
  prefixItems: [{ type: 'string' }, { type: 'number' }],
};

/** A form that exposes the tuple as a child. */
const schema: BlueprintSchema = {
  type: 'object',
  properties: { focus: tuple },
};

/** A form with an empty fixed place beyond the extent of each list edit. */
const threePlaceSchema: BlueprintSchema = {
  type: 'object',
  properties: {
    focus: {
      type: 'array',
      prefixItems: [
        { type: 'string' },
        { type: 'number' },
        { type: 'boolean' },
      ],
    },
  },
};

// filid:contract settle-tuple-place-lifetime
describe('tuple fixed place lifetime', () => {
  it('keeps both empty tuple nodes when replacing a rejected source', () => {
    const { at } = mountPublicTree(schema, { focus: 'bad' });
    const focus = at('/focus');
    const first = at('/focus/0');
    const second = at('/focus/1');
    const childrenEvents: number[] = [];
    const unsubscribe = focus.subscribe(({ type }) => {
      if (type & FieldNodeEventType.UpdateChildren) childrenEvents.push(type);
    });

    focus.setValue({ '0': 'left' });
    unsubscribe();

    expect(focus.source).toEqual({ '0': 'left' });
    expect(focus.isMisfit).toBe(true);
    expect(focus.value).toEqual([]);
    expect.soft(at('/focus/0') === first).toBe(true);
    expect.soft(at('/focus/1') === second).toBe(true);
    expect(childrenEvents).toEqual([]);
  });

  it('keeps the unfilled fixed node on replacement by an equally short array', () => {
    const { at } = mountPublicTree(schema, { focus: ['a'] });
    const second = at('/focus/1');

    at('/focus').setValue(['b']);

    expect(at('/focus').value).toEqual(['b']);
    expect(at('/focus/1') === second).toBe(true);
  });

  it('renews only the former member when replacing an array with a non-array', () => {
    const { at } = mountPublicTree(schema, { focus: ['a'] });
    const first = at('/focus/0');
    const second = at('/focus/1');

    at('/focus').setValue({ '0': 'x' });

    expect(at('/focus/0') === first).toBe(false);
    expect(at('/focus/1') === second).toBe(true);
  });

  it('keeps an empty fixed object node and its child on a scalar write', () => {
    const { at } = mountPublicTree(
      {
        type: 'object',
        properties: {
          focus: {
            type: 'array',
            prefixItems: [
              { type: 'object', properties: { a: { type: 'string' } } },
            ],
          },
        },
      },
      {},
    );
    const item = at('/focus/0');
    const child = at('/focus/0/a');

    at('/focus').setValue('zzz');

    expect.soft(at('/focus/0') === item).toBe(true);
    expect(at('/focus/0/a') === child).toBe(true);
  });

  it('keeps empty fixed nodes on a whole write to the tuple ancestor', () => {
    const { at } = mountPublicTree(
      {
        type: 'object',
        properties: {
          focus: { type: 'object', properties: { t: tuple } },
        },
      },
      { focus: {} },
    );
    const first = at('/focus/t/0');
    const second = at('/focus/t/1');

    at('/focus').setValue({ t: 'q' });

    expect.soft(at('/focus/t/0') === first).toBe(true);
    expect(at('/focus/t/1') === second).toBe(true);
  });

  it('keeps the untouched fixed place through pop, push, and clear', () => {
    const { at, arrayAt } = mountPublicTree(threePlaceSchema, {
      focus: ['a', 1],
    });
    const focus = arrayAt('/focus');
    const first = at('/focus/0');
    const second = at('/focus/1');
    const third = at('/focus/2');

    expect(focus.pop()).toBe(1);
    const emptied = at('/focus/1');
    expect.soft(at('/focus/0')).toBe(first);
    expect.soft(emptied).not.toBe(second);
    expect.soft(at('/focus/2')).toBe(third);

    expect(focus.push('p')).toBe(2);
    const filled = at('/focus/1');
    expect.soft(at('/focus/0')).toBe(first);
    expect.soft(filled).not.toBe(emptied);
    expect.soft(at('/focus/2')).toBe(third);

    focus.clear();
    expect.soft(at('/focus/0')).not.toBe(first);
    expect.soft(at('/focus/1')).not.toBe(filled);
    expect(at('/focus/2')).toBe(third);
  });

  it('keeps the third fixed place when removal and insertion shift members', () => {
    const { at, arrayAt } = mountPublicTree(threePlaceSchema, {
      focus: ['a', 1],
    });
    const focus = arrayAt('/focus');
    const first = at('/focus/0');
    const second = at('/focus/1');
    const third = at('/focus/2');

    expect(focus.remove(0)).toBe('a');
    const shifted = at('/focus/0');
    const emptied = at('/focus/1');
    expect.soft(shifted).not.toBe(first);
    expect.soft(shifted).not.toBe(second);
    expect.soft(emptied).not.toBe(second);
    expect.soft(at('/focus/2')).toBe(third);

    expect(focus.insert(0, 'i')).toBe(2);
    expect.soft(at('/focus/0')).not.toBe(shifted);
    expect.soft(at('/focus/1')).not.toBe(emptied);
    expect.soft(at('/focus/1')).not.toBe(shifted);
    expect(at('/focus/2')).toBe(third);
  });

  it('renews only the first fixed place when pushing onto a rejected source', () => {
    const { at, arrayAt } = mountPublicTree(threePlaceSchema, { focus: 'bad' });
    const first = at('/focus/0');
    const second = at('/focus/1');
    const third = at('/focus/2');

    expect(arrayAt('/focus').push('p')).toBe(1);

    expect.soft(at('/focus/0')).not.toBe(first);
    expect.soft(at('/focus/1')).toBe(second);
    expect(at('/focus/2')).toBe(third);
  });

  it('discards dormant tail sources when a whole write shortens a hidden tuple', () => {
    const { root, at } = mountPublicTree(
      {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '#/show', unsetOnInactive: true },
            prefixItems: [{ type: 'string' }],
            items: { type: 'string', controls: { unsetOnInactive: false } },
          },
        },
      },
      { show: true, list: ['first', 'tail'] },
    );

    at('/show').setValue(false);
    expect(root.inactiveValues).toEqual([{ path: '/list/1', value: 'tail' }]);

    root.setValue({ show: false, list: ['replacement'] });

    expect(root.inactiveValues).toEqual([
      { path: '/list', value: ['replacement'] },
    ]);
    at('/show').setValue(true);
    expect(at('/list').source).toEqual(['replacement']);
    expect(root.inactiveValues).toEqual([]);
  });
});
