// Open item A251: after the gates settle, settleLayout re-projects parts of the tree through
// repairProjection, which carries no checkpoint, so the row directory keeps the child ranges of the
// undecided projection. This file records, per Solve, every repair that changed the public child set
// of a container that stays live, and every container a later Solve serves from the preceding rows
// through readCheckpointContainer; where both happen to one container (the premise), the published
// view is compared with a fresh load of the same data and with the frozen full walk. The product
// modules are observed by vi.mock wraps that call the original and return its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '../../types/jsonSchema';
import type { FieldReading } from '../../settle/types/solvedState';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene, CorpusStep } from './fixtures/corpus/types';
import { writeAt } from './fixtures/corpus/writeAt';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { staleRowsProbe } from './fixtures/staleRows/staleRowsProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/staleRows/installStaleRowsProbe'));

/** One published reading without lifetimes, so a fresh load can be compared with it. */
const readPublished = (fields: ReadonlyMap<number, FieldReading>) =>
  [...fields.values()].map((reading) => ({
    path: reading.path.join('/'),
    strategy: reading.strategy,
    value: reading.value,
    output: reading.output,
    flags: reading.flags,
    types: reading.types,
    selected: reading.selectedDeclarationIds,
  }));

/** What one scene showed: the Solves where the premise held, each with its verdicts. */
interface SceneRecord {
  /** Repairs without a checkpoint that changed a live container's public children. */
  repairsChangingChildren: number;
  /** Containers served from the preceding rows. */
  served: number;
  /** Solves where a container a repair changed was later served from the rows. */
  premiseSolves: number;
  /** Premise Solves compared with a fresh load (the last Solve of its step, when a mount is given). */
  freshCompared: number;
  premise: string[];
  freshDifferences: string[];
  walkDifferences: string[];
}

/**
 * Run one scene and judge every Solve where a container changed by a repair is later served from
 * the rows: against a fresh load of the data after its step, and against the frozen full walk.
 */
async function observeScene(scene: CorpusScene, mount?: (data: unknown) => ReturnType<CorpusScene['mount']>): Promise<SceneRecord> {
  const record: SceneRecord = { repairsChangingChildren: 0, served: 0, premiseSolves: 0, freshCompared: 0, premise: [], freshDifferences: [], walkDifferences: [] };
  const changedAt = new Map<string, string>();
  const premiseSolves: { label: string; published: ReturnType<typeof readPublished>; step: string }[] = [];
  const values = new Map<string, unknown>();
  const lastSolveOfStep = new Map<string, string>();
  staleRowsProbe.reset();
  const { differences } = await observeFullWalk(scene, {
    inspect: (call, label) => {
      lastSolveOfStep.set(label.replace(/ solve \d+$/, ''), label);
      const { repairs, served } = staleRowsProbe.take();
      let holds = false;
      for (const container of served) {
        record.served++;
        const changed = changedAt.get(container.pointer);
        if (changed !== undefined) {
          holds = true;
          record.premise.push(
            `${label}: ${container.pointer || '/'} served from rows, changed by a repair in ${changed}; ` +
            `served children [${container.children().join(', ')}]`,
          );
        }
      }
      for (const repair of repairs) {
        if (repair.checkpoint) continue;
        for (const pointer of new Set([...repair.before.keys(), ...repair.after.keys()])) {
          const before = repair.before.get(pointer);
          const after = repair.after.get(pointer);
          if (!after?.isLive || before?.children === after.children) continue;
          record.repairsChangingChildren++;
          changedAt.set(pointer, label);
          record.premise.push(`${label}: repair changed ${pointer || '/'} [${before?.children ?? 'absent'}] -> [${after.children}]`);
        }
      }
      if (holds) record.premiseSolves++;
      if (holds) premiseSolves.push({ label, published: readPublished(call.product!.view.fields), step: label.replace(/ solve \d+$/, '') });
    },
    afterStep: (root, step) => values.set(step, structuredClone(root.value)),
  });
  record.walkDifferences.push(...differences.filter((line) => premiseSolves.some(({ label }) => line.startsWith(`${label} `))));
  for (const { label, published, step } of premiseSolves) {
    const lastOfStep = lastSolveOfStep.get(step) === label;
    if (!mount || !lastOfStep || !values.has(step)) continue;
    record.freshCompared++;
    const data = values.get(step);
    let fresh: ReturnType<typeof readPublished> | undefined;
    await observeFullWalk(
      { name: `${scene.name} fresh`, mount: () => mount(data), steps: [] },
      { inspect: (call) => { fresh = readPublished(call.product!.view.fields); } },
    );
    staleRowsProbe.take();
    if (JSON.stringify(fresh) !== JSON.stringify(published))
      record.freshDifferences.push(`${label} data ${JSON.stringify(data)}: published ${JSON.stringify(published)} fresh ${JSON.stringify(fresh)}`);
  }
  return record;
}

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

  it('corpus K: how often the premise holds, and the verdicts there', async () => {
    const totals = { scenes: 0, repairsChangingChildren: 0, served: 0, premiseSolves: 0, premiseScenes: [] as string[], freshDifferences: [] as string[], walkDifferences: [] as string[] };
    for (const scene of createCorpus()) {
      totals.scenes++;
      const record = await observeScene(scene);
      totals.repairsChangingChildren += record.repairsChangingChildren;
      totals.served += record.served;
      totals.premiseSolves += record.premiseSolves;
      if (record.premise.some((line) => line.includes('served from rows'))) totals.premiseScenes.push(scene.name);
      totals.walkDifferences.push(...record.walkDifferences.map((line) => `${scene.name} ${line}`));
    }
    dumpObserved('a251 corpus', totals);
    expect({ scenes: totals.scenes, premiseSolves: totals.premiseSolves, premiseScenes: totals.premiseScenes }).toEqual({
      scenes: 41,
      premiseSolves: 3,
      premiseScenes: [
        'facts s2c branch closes to terminal and reopens',
        'facts x7 the gate on the defaulted child',
        'scene 2 middle property gated off and on',
      ],
    });
    expect(totals.walkDifferences).toEqual([]);
  });
});
