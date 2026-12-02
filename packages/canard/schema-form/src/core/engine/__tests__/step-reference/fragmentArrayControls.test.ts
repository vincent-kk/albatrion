import { describe, expect, it } from 'vitest';

import { observeEdge } from './observeEdge';
import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Form whose array `list` takes its positions from a fragment gated by `on`.
 * @param fragment - Positional declarations of the fragment.
 * @param controls - Child controls the fragment declares besides its gate.
 * @param base - Positional declarations of the array itself.
 * @returns Schema with the switches `on`, `clear` and `seed` beside `list`.
 */
const fragmentForm = (
  fragment: Schema,
  controls: Schema,
  base: Schema = {},
): Schema => ({
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    clear: { type: 'boolean' },
    seed: { type: 'string' },
    list: {
      type: 'array',
      ...base,
      allOf: [
        {
          ...fragment,
          controls: { active: '../on === true', ...controls },
        },
      ],
    },
  },
});

describe('a fragment control applies to every array position the fragment declares', () => {
  it('derives every item of items, a pushed item included, only while the fragment is on', () => {
    const schema = fragmentForm(
      { items: { type: 'string' } },
      { derived: '../seed' },
      { items: { type: 'string' } },
    );
    const on = play(schema, { on: true, seed: 'S', list: ['a', 'b'] });
    expect(on.readings.get('/list/0')?.output).toBe('a');
    const seeded = step(schema, on.state, { path: '/seed', value: 'T' });
    expect(seeded.readings.get('/list/0')?.output).toBe('T');
    expect(seeded.readings.get('/list/1')?.output).toBe('T');
    const pushed = step(schema, seeded.state, {
      kind: 'push',
      path: '/list',
      value: 'c',
    });
    expect(pushed.readings.get('/list/2')?.output).toBe('T');
    const off = play(schema, { on: false, seed: 'S', list: ['a'] });
    const written = step(schema, off.state, { path: '/seed', value: 'T' });
    expect(written.readings.get('/list/0')?.output).toBe('a');
  });

  it('gives the default to the prefixItems positions and the items tail the fragment declares', () => {
    const schema = fragmentForm(
      { prefixItems: [{ type: 'string' }], items: { type: 'string' } },
      { default: 'D' },
    );
    const loaded = play(schema, { on: true, list: [undefined, undefined] });
    expect(loaded.readings.get('/list/0')?.output).toBe('D');
    expect(loaded.readings.get('/list/1')?.output).toBe('D');
  });

  it('resets interaction on every item on the predicate edge', () => {
    const schema = fragmentForm(
      { items: { type: 'string' } },
      { resetInteraction: '../clear === true' },
    );
    const before = play(schema, { on: true, clear: false, list: ['a', 'b'] });
    const cleared = step(schema, before.state, { path: '/clear', value: true });
    expect(observeEdge(before.state, cleared).interactionResets).toEqual([
      '/list/0',
      '/list/1',
    ]);
  });

  it('leaves the positions the fragment does not declare untouched', () => {
    const schema = fragmentForm(
      { prefixItems: [{ type: 'string' }] },
      { derived: '../seed' },
      { prefixItems: [{ type: 'string' }], items: { type: 'string' } },
    );
    const loaded = play(schema, { on: true, seed: 'S', list: ['a', 'b'] });
    const seeded = step(schema, loaded.state, { path: '/seed', value: 'T' });
    expect(seeded.readings.get('/list/0')?.output).toBe('T');
    expect(seeded.readings.get('/list/1')?.output).toBe('b');
    const legacy = fragmentForm(
      { items: [{ type: 'string' }] },
      { derived: '../seed' },
      { items: [{ type: 'string' }], additionalItems: { type: 'string' } },
    );
    const tuple = play(legacy, { on: true, seed: 'S', list: ['a', 'b'] });
    const written = step(legacy, tuple.state, { path: '/seed', value: 'T' });
    expect(written.readings.get('/list/0')?.output).toBe('T');
    expect(written.readings.get('/list/1')?.output).toBe('b');
  });
});
