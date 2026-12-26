import { describe, expect, it } from 'vitest';

import { observeEdge } from './observeEdge';
import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/**
 * Form whose `name` field takes a commit predicate from the root's `fields` entry.
 * @param controls - Controls of the entry targeting `name`, written relative to the root.
 * @returns Schema with the switches `show` and `clear` beside `name`.
 */
const fieldsForm = (controls: Schema): Schema => ({
  type: 'object',
  properties: {
    show: { type: 'boolean' },
    clear: { type: 'boolean' },
    name: { type: 'string', controls: { active: '../show === true' } },
  },
  controls: { fields: [{ targets: ['name'], controls }] },
});

describe('a commit predicate of a fields entry reads from the owner', () => {
  it('resets interaction of the target on the owner-relative predicate edge', () => {
    const schema = fieldsForm({ resetInteraction: './clear === true' });
    const before = play(schema, { show: true, clear: false, name: 'x' });
    const cleared = step(schema, before.state, { path: '/clear', value: true });
    expect(observeEdge(before.state, cleared).interactionResets).toEqual([
      '/name',
    ]);
  });
});
