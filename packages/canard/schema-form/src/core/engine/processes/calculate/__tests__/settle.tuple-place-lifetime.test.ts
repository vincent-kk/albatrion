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

/** A form whose third fixed place lies past the length of the list, so no field stands there. */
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
  it('has no tuple place while its source is rejected and replaced', () => {
    const { root, at } = mountPublicTree(schema, { focus: 'bad' });
    const focus = at('/focus');
    expect(root.find('/focus/0')).toBeNull();
    expect(root.find('/focus/1')).toBeNull();
    const childrenEvents: number[] = [];
    const unsubscribe = focus.subscribe(({ type }) => {
      if (type & FieldNodeEventType.UpdateChildren) childrenEvents.push(type);
    });

    focus.setValue({ '0': 'left' });
    unsubscribe();

    expect(focus.source).toEqual({ '0': 'left' });
    expect(focus.isMisfit).toBe(true);
    expect(focus.value).toBeUndefined();
    expect.soft(root.find('/focus/0')).toBeNull();
    expect.soft(root.find('/focus/1')).toBeNull();
    expect(childrenEvents).toEqual([]);
  });

  it('has no place past the length on replacement by an equally short array', () => {
    const { root, at } = mountPublicTree(schema, { focus: ['a'] });
    expect(root.find('/focus/1')).toBeNull();

    at('/focus').setValue(['b']);

    expect(at('/focus').value).toEqual(['b']);
    expect(root.find('/focus/1')).toBeNull();
  });

  it('removes the former member when replacing an array with a non-array', () => {
    const { root, at } = mountPublicTree(schema, { focus: ['a'] });
    expect(at('/focus/0').value).toBe('a');
    expect(root.find('/focus/1')).toBeNull();

    at('/focus').setValue({ '0': 'x' });

    expect(root.find('/focus/0')).toBeNull();
    expect(root.find('/focus/1')).toBeNull();
    expect(at('/focus').value).toBeUndefined();
  });

  it('has no object place or child in an empty tuple across a scalar write', () => {
    const { root, at } = mountPublicTree(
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
    expect(root.find('/focus/0')).toBeNull();
    expect(root.find('/focus/0/a')).toBeNull();

    at('/focus').setValue('zzz');

    expect.soft(root.find('/focus/0')).toBeNull();
    expect(root.find('/focus/0/a')).toBeNull();
    expect(at('/focus').value).toBeUndefined();
  });

  it('has no tuple places across a whole write to the tuple ancestor', () => {
    const { root, at } = mountPublicTree(
      {
        type: 'object',
        properties: {
          focus: { type: 'object', properties: { t: tuple } },
        },
      },
      { focus: {} },
    );
    expect(root.find('/focus/t/0')).toBeNull();
    expect(root.find('/focus/t/1')).toBeNull();

    at('/focus').setValue({ t: 'q' });

    expect.soft(root.find('/focus/t/0')).toBeNull();
    expect(root.find('/focus/t/1')).toBeNull();
  });

  it('has places only up to the length through pop, push, and clear', () => {
    const { root, at, arrayAt } = mountPublicTree(threePlaceSchema, {
      focus: ['a', 1],
    });
    const focus = arrayAt('/focus');
    const first = at('/focus/0');
    const second = at('/focus/1');
    expect(root.find('/focus/2')).toBeNull();

    expect(focus.pop()).toBe(1);
    expect.soft(at('/focus/0')).toBe(first);
    expect.soft(root.find('/focus/1')).toBeNull();

    expect(focus.push('p')).toBe(2);
    const filled = at('/focus/1');
    expect.soft(at('/focus/0')).toBe(first);
    expect.soft(filled).not.toBe(second);
    expect.soft(filled.value).toBeUndefined();
    expect.soft(root.find('/focus/2')).toBeNull();

    focus.clear();
    expect.soft(root.find('/focus/0')).toBeNull();
    expect.soft(root.find('/focus/1')).toBeNull();
    expect(root.find('/focus/2')).toBeNull();
  });

  it('has no third place while removal and insertion shift members', () => {
    const { root, at, arrayAt } = mountPublicTree(threePlaceSchema, {
      focus: ['a', 1],
    });
    const focus = arrayAt('/focus');
    const first = at('/focus/0');
    const second = at('/focus/1');
    expect(root.find('/focus/2')).toBeNull();

    expect(focus.remove(0)).toBe('a');
    const shifted = at('/focus/0');
    expect.soft(shifted).not.toBe(first);
    expect.soft(shifted).not.toBe(second);
    expect.soft(shifted.value).toBe('1');
    expect.soft(root.find('/focus/1')).toBeNull();
    expect.soft(root.find('/focus/2')).toBeNull();

    expect(focus.insert(0, 'i')).toBe(2);
    expect.soft(at('/focus/0')).not.toBe(shifted);
    expect.soft(at('/focus/1')).not.toBe(shifted);
    expect.soft(at('/focus/0').value).toBe('i');
    expect.soft(at('/focus/1').value).toBe(1);
    expect(root.find('/focus/2')).toBeNull();
  });

  it('creates only the first place when pushing onto a rejected source', () => {
    const { root, at, arrayAt } = mountPublicTree(threePlaceSchema, {
      focus: 'bad',
    });
    expect(root.find('/focus/0')).toBeNull();
    expect(root.find('/focus/1')).toBeNull();
    expect(root.find('/focus/2')).toBeNull();

    expect(arrayAt('/focus').push('p')).toBe(1);

    expect.soft(at('/focus/0').value).toBe('p');
    expect.soft(root.find('/focus/1')).toBeNull();
    expect(root.find('/focus/2')).toBeNull();
  });

  it('keeps the sources of a hidden tuple when a whole write names it', () => {
    const { root, at } = mountPublicTree(
      {
        type: 'object',
        properties: {
          show: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '#/show' },
            prefixItems: [{ type: 'string' }],
            items: { type: 'string' },
          },
        },
      },
      { show: true, list: ['first', 'tail'] },
    );

    at('/show').setValue(false);
    expect(root.inactiveValues).toEqual([
      { path: '/list', value: ['first', 'tail'] },
    ]);

    root.setValue({ show: false, list: ['replacement'] });

    expect(root.inactiveValues).toEqual([
      { path: '/list', value: ['first', 'tail'] },
    ]);
    at('/show').setValue(true);
    expect(at('/list').source).toEqual(['first', 'tail']);
    expect(root.inactiveValues).toEqual([]);
  });
});
