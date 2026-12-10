// Design design-s3-kept-and-close.md, run BEFORE it is built: present(l) of its section 1 computed in
// the test from P, J and this Solve's published tree, against judge W's frozen full walk in every
// Solve with a preceding view (X1), with theorem U, the parent member (C) and the departure roots of
// slice S-b (R-b1) read in the same Solves. Every count is pinned whole in PRESENCE_PINS; a pin that
// records a refutation says so in its title.
import { describe, expect, it, vi } from 'vitest';

import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { observePresence } from './fixtures/claims/observePresence';
import { PRESENCE_PINS } from './fixtures/claims/presencePins';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { observeFamily, families } from './fixtures/presenceByTree.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

describe('X1, U, C and R-b1: presence by the published tree against the frozen full walk', () => {
  it.each(
    Object.keys(families).map((family) => [
      family,
      family === 'K' || family === 'otherFamily'
        ? 'refutes lists at a front removal of a list, and U by object identity'
        : 'refutes U by object identity',
    ]).filter(([family]) => family !== 'K'),
  )('family %s: %s', async (family) => {
    const { totals } = await observeFamily(families[family]);
    dumpObserved(`family ${family}`, totals);
    expect(totals).toEqual(PRESENCE_PINS.families[family]);
  });
});

describe('X1: the two cases the builder found', () => {
  const s2c = families.K.find(
    ({ name }) => name === 'facts s2c branch closes to terminal and reopens',
  )!;
  const r1 = createRuleReadingScenes().R1;
  it.each([
    ['s2c', s2c],
    ['R1', r1],
  ] as const)(
    '%s: every departure with present and the rule that decided it',
    async (key, scene) => {
      const { solves } = await observePresence(scene);
      const departures = solves.flatMap(({ label, presence }) =>
        presence.departures.map((line) => `${label} ${line}`),
      );
      dumpObserved(`builder ${key}`, departures);
      expect(departures).toEqual(PRESENCE_PINS.builder[key]);
    },
  );
});

describe('X2 to X6: the design section 8 scenes, product and present against the frozen full walk', () => {
  const scenes = createPresenceScenes();
  it.each(Object.keys(scenes).filter((key) => key !== 'X4'))('%s', async (key) => {
    const { solves, views, differences } = await observePresence(scenes[key]);
    const record = {
      views,
      w: differences,
      solves: solves.map(({ label, presence }) => ({
        label,
        asked: presence.asked,
        differences: presence.differences,
        departures: presence.departures,
        departureRoots: presence.departureRoots,
        theorem:
          presence.theorem === 'no P tree'
            ? presence.theorem
            : { ...presence.theorem, unnamed: presence.theorem.unnamed.length },
        parents: presence.parents,
      })),
    };
    dumpObserved(`scene ${key}`, record);
    expect(record).toEqual(PRESENCE_PINS.scenes[key]);
  });
});
