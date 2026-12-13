// Open item A251: after the gates settle, settleLayout re-projects parts of the tree through
// repairProjection, which carries no checkpoint, so the row directory keeps the child ranges of the
// undecided projection. This file records, per Solve, every repair that changed the public child set
// of a container that stays live, and every container a later Solve serves from the preceding rows
// through readCheckpointContainer; where both happen to one container (the premise), the published
// view is compared with a fresh load of the same data and with the frozen full walk. The product
// modules are observed by vi.mock wraps that call the original and return its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '../../types/jsonSchema';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusStep } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeScene } from './fixtures/staleRowsAfterRepair.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/staleRows/installStaleRowsProbe'));

const box = (allOf: AuthoredSchema[], extra: Record<string, AuthoredSchema> = {}): AuthoredSchema => ({
  type: 'object',
  properties: {
    u: { type: 'number' },
    s: { type: 'number' },
    box: { type: 'object', properties: { on: { type: 'boolean' }, ...extra }, allOf },
  },
});
const thenExtra: AuthoredSchema[] = [{
  if: { properties: { on: { const: true } }, required: ['on'] },
  then: { properties: { extra: { type: 'string' } } },
}];
const unrelated: CorpusStep[] = [writeAt('/u', 1), writeAt('/u', 2)];

/** The forms the brief names; each changes a child set in an earlier operation, then writes `/u`. */
const FORMS: Record<string, { schema: AuthoredSchema; value: unknown; steps: CorpusStep[] }> = {
  'allOf adds a property': { schema: box(thenExtra), value: { box: { on: false } }, steps: [writeAt('/box/on', true), ...unrelated] },
  'allOf removes a property': { schema: box(thenExtra), value: { box: { on: true, extra: 'e' } }, steps: [writeAt('/box/on', false), ...unrelated] },
  'if/then/else switches the property': {
    schema: box([{
      if: { properties: { on: { const: true } }, required: ['on'] },
      then: { properties: { a: { type: 'string' } } },
      else: { properties: { b: { type: 'string' } } },
    }]),
    value: { box: { on: false } }, steps: [writeAt('/box/on', true), ...unrelated, writeAt('/box/on', false), ...unrelated],
  },
  'oneOf switch inside a live object': {
    schema: {
      type: 'object',
      properties: {
        u: { type: 'number' },
        box: {
          type: 'object',
          properties: { kind: { type: 'string', enum: ['a', 'b'] } },
          oneOf: [
            { properties: { kind: { const: 'a' }, a: { type: 'string' } } },
            { properties: { kind: { const: 'b' }, b: { type: 'number' } } },
          ],
        },
      },
    },
    value: { box: { kind: 'a' } }, steps: [writeAt('/box/kind', 'b'), ...unrelated, writeAt('/box/kind', 'a'), ...unrelated],
  },
  'a gate turns a child not live': {
    schema: box([], { k: { type: 'string', controls: { active: '../on' } } }),
    value: { box: { on: true, k: 'x' } }, steps: [writeAt('/box/on', false), ...unrelated, writeAt('/box/on', true), ...unrelated],
  },
  'an array item gains a gated child': {
    schema: {
      type: 'object',
      properties: {
        u: { type: 'number' },
        list: { type: 'array', items: { type: 'object', properties: { on: { type: 'boolean' } }, allOf: thenExtra } },
      },
    },
    value: { list: [{ on: false }, { on: false }] }, steps: [writeAt('/list/1/on', true), ...unrelated, writeAt('/list/1/on', false), ...unrelated],
  },
  'a gate decided by a formula, two Solves in one operation': {
    schema: box(thenExtra, { on: { type: 'boolean', controls: { derived: '../../s > 0' } } }),
    value: { s: 0, box: {} }, steps: [writeAt('/s', 1), ...unrelated, writeAt('/s', 0), ...unrelated],
  },
  'a default that makes a second Solve': {
    schema: box(thenExtra, { on: { type: 'boolean' }, d: { type: 'boolean', default: true } }),
    value: { box: { on: false } }, steps: [writeAt('/box/on', true), ...unrelated],
  },
  'a default inside the gated branch': {
    schema: box([{
      if: { properties: { on: { const: true } }, required: ['on'] },
      then: { properties: { extra: { type: 'string', default: 'x' } } },
    }]),
    value: { box: { on: false } }, steps: [writeAt('/box/on', true), ...unrelated, writeAt('/box/on', false), ...unrelated],
  },
  'a gate in a formula loop that settles in a sweep': {
    schema: {
      type: 'object',
      properties: {
        u: { type: 'number' },
        s: { type: 'number' },
        a: { type: 'number', controls: { derived: '(../b ?? 0) > 0 ? 1 : (../s ?? 0)' } },
        b: { type: 'number', controls: { derived: '(../a ?? 0) > 0 ? 1 : 0' } },
        box: {
          type: 'object',
          properties: { on: { type: 'boolean', controls: { derived: '../../b > 0' } } },
          allOf: thenExtra,
        },
      },
    },
    value: { s: 0, box: {} }, steps: [writeAt('/s', 1), ...unrelated],
  },
};

/** Premise Solves and fresh comparisons per form, as the present engine shows them. */
const PREMISE_PINS: Record<string, { premiseSolves: number; freshCompared: number }> = {
  'allOf adds a property': { premiseSolves: 2, freshCompared: 2 },
  'allOf removes a property': { premiseSolves: 2, freshCompared: 2 },
  'if/then/else switches the property': { premiseSolves: 4, freshCompared: 4 },
  'oneOf switch inside a live object': { premiseSolves: 0, freshCompared: 0 },
  'a gate turns a child not live': { premiseSolves: 4, freshCompared: 4 },
  'an array item gains a gated child': { premiseSolves: 5, freshCompared: 5 },
  'a gate decided by a formula, two Solves in one operation': { premiseSolves: 3, freshCompared: 3 },
  'a default that makes a second Solve': { premiseSolves: 2, freshCompared: 2 },
  'a default inside the gated branch': { premiseSolves: 5, freshCompared: 5 },
  'a gate in a formula loop that settles in a sweep': { premiseSolves: 1, freshCompared: 1 },
};

describe('A251: a container served from rows after a repair, against a fresh load', () => {
  it.each(Object.keys(FORMS))('%s', async (name) => {
    const { schema, value, steps } = FORMS[name];
    const mount = (data: unknown) => mountForm(schema, data);
    const record = await observeScene({ name, mount: () => mount(value), steps }, mount);
    dumpObserved(`a251 ${name}`, record);
    expect({ premiseSolves: record.premiseSolves, freshCompared: record.freshCompared })
      .toEqual(PREMISE_PINS[name]);
    expect(record.freshDifferences).toEqual([]);
    expect(record.walkDifferences).toEqual([]);
  });
});
