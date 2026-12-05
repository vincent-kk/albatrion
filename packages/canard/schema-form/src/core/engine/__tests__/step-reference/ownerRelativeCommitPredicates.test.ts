import { describe, expect, it } from 'vitest';

import { observeEdge } from './observeEdge';
import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Form whose `name` field takes a commit predicate from the root's `fields` entry.
 * @param controls - Controls of the entry targeting `name`, written relative to the root.
 * @returns Schema with the switches `show`, `drop` and `clear` beside `name`.
 */
const fieldsForm = (controls: Schema): Schema => ({
  type: 'object',
  properties: {
    show: { type: 'boolean' },
    drop: { type: 'boolean' },
    clear: { type: 'boolean' },
    name: { type: 'string', controls: { active: '../show === true' } },
  },
  controls: { fields: [{ targets: ['name'], controls }] },
});

describe('a commit predicate of a fields entry reads from the owner', () => {
  it('clears the target on departure when the owner-relative unset predicate holds', () => {
    const schema = fieldsForm({ unsetOnInactive: './drop === true' });
    const shown = play(schema, { show: true, drop: true, name: 'x' });
    const hidden = step(schema, shown.state, { path: '/show', value: false });
    const back = step(schema, hidden.state, { path: '/show', value: true });
    expect(back.readings.get('/name')?.output).toBeUndefined();
    const kept = play(schema, { show: true, drop: false, name: 'x' });
    const keptHidden = step(schema, kept.state, {
      path: '/show',
      value: false,
    });
    const keptBack = step(schema, keptHidden.state, {
      path: '/show',
      value: true,
    });
    expect(keptBack.readings.get('/name')?.output).toBe('x');
  });

  it('resets interaction of the target on the owner-relative predicate edge', () => {
    const schema = fieldsForm({ resetInteraction: './clear === true' });
    const before = play(schema, { show: true, clear: false, name: 'x' });
    const cleared = step(schema, before.state, { path: '/clear', value: true });
    expect(observeEdge(before.state, cleared).interactionResets).toEqual([
      '/name',
    ]);
  });
});
