// The scenes X1 to X7 and the readings F6, F7 and F8 of design-flags-as-readers.md section 6, run
// on the present code. Each scene only observes; its facts are pinned whole in FLAG_READING_FACTS,
// and each title states what the pinned values decide. D140: the calls follow the reference
// interpreter's per-scene calls, the order is measured (D138) and a blocked flag contributes nothing (D137).
import { describe, expect, it, vi } from 'vitest';

import { generateCorpus } from '../differential-probe/corpus/generateCorpus';
import type { ProbeForm } from '../differential-probe/types';
import { createDiscoveryRing } from '../../settle/solve/__tests__/fixtures/generalSchedule/createDiscoveryRing';
import { gateCallForms } from '../../settle/solve/__tests__/fixtures/generalSchedule/gateCallForms';
import { heldLoopDiscovery } from '../../settle/solve/__tests__/fixtures/generalSchedule/heldLoopDiscovery';
import { shapeCoverage } from '../../settle/solve/__tests__/fixtures/generalSchedule/shapeCoverage';
import { thrown } from './fixtures/claims/createFailureScenes';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { createFlagReadingScenes } from './fixtures/flags/createFlagReadingScenes';
import { createFlagReviewScenes } from './fixtures/flags/createFlagReviewScenes';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusStep } from './fixtures/corpus/types';
import { requireAt, writeAt } from './fixtures/corpus/writeAt';
import { createFlagContext } from './fixtures/flags/flagCallLog';
import { FLAG_READING_FACTS } from './fixtures/flags/flagReadingPins';
import { type FlagSolve, observeFlagReadings } from './fixtures/flags/observeFlagReadings';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));
await vi.hoisted(() => import('./fixtures/flags/installLayoutProbe'));

const scenes = createFlagReadingScenes();
const twinKeys = Object.keys(scenes).filter((key) => key.startsWith('X1 '));
const livenessKeys = Object.keys(scenes).filter((key) => key.startsWith('X2 '));

/** A pinned fact, typed by the caller. */
const pinned = <T,>(key: string) => FLAG_READING_FACTS[key] as T;

/** X1: in every Solve whose flag read differs from the preceding flag call's, whether the twin was called. */
function readTwinChanges(solves: readonly FlagSolve[]): string[] {
  const lines: string[] = [];
  let previous: string | undefined;
  for (const { label, calls, flags } of solves) {
    const flag = calls.find(({ name }) => name === 'f');
    if (!flag) {
      lines.push(`${label} flag not called`);
      continue;
    }
    if (previous !== undefined && flag.value !== previous) {
      const twin = calls.find(({ name }) => name === 't');
      lines.push(
        `${label} flag read ${previous} -> ${flag.value} (/h flags ${flags['/h']}) twin ${twin ? `called with ${twin.value}` : 'not called'}`,
      );
    }
    previous = flag.value;
  }
  return lines;
}

/** Which journal sets name a pointer. */
const readNaming = (solve: FlagSolve, pointer: string) => {
  const sets = Object.entries(solve.journal ?? {}).filter(([, members]) => (members as ReadonlySet<string>).has(pointer));
  return sets.map(([name]) => name).join(',') || 'none';
};

/** Every journal set of a Solve, members sorted. */
const readJournal = ({ journal }: FlagSolve) =>
  Object.entries(journal ?? {})
    .map(([name, members]) => `${name} [${[...(members as ReadonlySet<string>)].sort().join(' ')}]`)
    .join(' ');

/** X2: every Solve whose set of evaluated (host, schema path) differs from the preceding Solve's. */
function readSelectionChanges(solves: readonly FlagSolve[]): string[] {
  const lines: string[] = [];
  let previous: ReadonlySet<string> | undefined;
  for (const solve of solves) {
    const current = new Set(solve.keys);
    if (previous) {
      const added = [...current].filter((key) => !previous!.has(key));
      const removed = [...previous].filter((key) => !current.has(key));
      for (const [sign, key] of [...added.map((key) => ['+', key]), ...removed.map((key) => ['-', key])]) {
        const host = key.slice(0, key.indexOf(' '));
        lines.push(`${solve.label} ${sign}${key} consumer ${host} named by ${readNaming(solve, host === '/' ? '' : host)} | journal ${readJournal(solve)}`);
      }
    }
    previous = current;
  }
  return lines;
}

/** The lines of X2 whose consumer is in neither `computed` nor `registerTargets`. */
const isUnnamed = (line: string) => !/named by [^|]*(computed|registerTargets)/.test(line);

describe('X1 the twin gate: a changed flag read has a called twin gate', () => {
  for (const key of twinKeys) {
    const facts = pinned<{ changes: string[]; refutations: string[] }>(key);
    const title = !facts?.changes.length
      ? `does not reach the reading: ${key}, the flag read never changes`
      : facts.refutations.length
        ? `refutes the reading: ${key}, twin not called in ${facts.refutations.length} of ${facts.changes.length} changed Solves`
        : `confirms the reading: ${key}, twin called in all ${facts.changes.length} changed Solves`;
    it(title, async () => {
      const { solves } = await observeFlagReadings(scenes[key]);
      const changes = readTwinChanges(solves);
      const observed = {
        reads: solves.map(({ label, calls }) => `${label} ${calls.map(({ name, value }) => `${name}(${value})`).join(' ') || 'none'}`),
        changes,
        refutations: changes.filter((line) => line.endsWith('not called')),
      };
      dumpObserved(key, observed);
      expect(observed).toEqual(facts);
    });
  }
});

describe('X2 liveness and selection: a changed flag evaluation set names its consumer in the journal', () => {
  for (const key of livenessKeys) {
    const facts = pinned<{ changes: string[]; unnamed: string[] }>(key);
    const title = !facts?.changes.length
      ? `does not reach the reading: ${key}, the evaluated flags never change`
      : facts.unnamed.length
        ? `refutes the reading: ${key}, ${facts.unnamed.length} of ${facts.changes.length} changes name the consumer in neither computed nor registerTargets`
        : `confirms the reading: ${key}, all ${facts.changes.length} changes name the consumer in computed or registerTargets`;
    it(title, async () => {
      const { solves, steps } = await observeFlagReadings(scenes[key], key.startsWith('X2 flag inside') ? ['/h'] : []);
      const changes = readSelectionChanges(solves);
      const observed = {
        keys: solves.map(({ label, keys, calls }) => `${label} ${keys.join('; ') || 'none'} | calls ${calls.map(({ value }) => value).join(',') || 'none'}`),
        steps,
        changes,
        unnamed: changes.filter(isUnnamed),
      };
      dumpObserved(key, observed);
      expect(observed).toEqual(facts);
    });
  }
});

{
  const facts = pinned<{ compared: number; differences: string[] }>('X3');
  it(`${facts?.differences.length ? 'refutes' : 'confirms'} the reading: X3 readOutput and readProjectionOutput agree on ${facts?.compared} flag reads of X1 on the final root, ${facts?.differences.length} differ`, async () => {
    let compared = 0;
    const differences: string[] = [];
    for (const key of twinKeys)
      for (const { label, readerCount, readerDifferences } of (await observeFlagReadings(scenes[key])).solves) {
        compared += readerCount;
        for (const line of readerDifferences) differences.push(`${key} ${label} ${line}`);
      }
    const observed = { compared, differences };
    dumpObserved('X3', observed);
    expect(observed).toEqual(facts);
  });
}

/** Per Solve: kind, the watched fields' flags, the probe calls and the evaluations. */
const readSolveLines = (solves: readonly FlagSolve[], pointers: readonly string[] = ['/h']) =>
  solves.map(
    ({ label, kind, flags, calls, evaluations }) =>
      `${label} ${kind} ${pointers.map((pointer) => `${pointer} flags ${flags[pointer] ?? 'none'}`).join(' ')} calls ${calls.map(({ name, value }) => `${name}(${value})`).join(' ') || 'none'} evaluations ${evaluations.join('; ') || 'none'}`,
  );

it('X4 a blocked flag is not called and contributes nothing to the diagnostic view (D137); the recovery reuses the load\'s result (D140)', async () => {
  thrown.length = 0;
  const { solves, steps } = await observeFlagReadings(scenes['X4 blocked']);
  const observed = { solves: readSolveLines(solves), steps, thrown: [...thrown] };
  dumpObserved('X4', observed);
  expect(observed).toEqual(pinned('X4'));
});

it('confirms the reading: X5 the flag is evaluated once per Solve on the last layout, whatever the earlier layouts held', async () => {
  const { solves } = await observeFlagReadings(scenes['X5 several layouts']);
  const observed = {
    solves: readSolveLines(solves),
    layouts: solves.map(({ label, layouts }) => `${label} ${layouts.length} layouts: ${layouts.map((line, index) => `[${index + 1}] ${line}`).join(' ')}`),
  };
  dumpObserved('X5', observed);
  expect(observed).toEqual(pinned('X5'));
});

it('X6 a throwing flag is called and reported again in every Solve while it throws, and not after it recovers', async () => {
  thrown.length = 0;
  const { solves, steps } = await observeFlagReadings(scenes['X6 retry across Solves']);
  const observed = { solves: readSolveLines(solves), steps, thrown: [...thrown] };
  dumpObserved('X6', observed);
  expect(observed).toEqual(pinned('X6'));
});

it('X7 the root fields flag for z is called first, at its occurrence (order by measurement, D138)', async () => {
  const { solves } = await observeFlagReadings(scenes['X7 order'], ['/a', '/m', '/z']);
  const observed = {
    calls: solves.map(({ label, calls }) => `${label} ${calls.map(({ value }) => value).join(',')}`),
    keys: solves.map(({ label, keys }) => `${label} ${keys.join('; ')}`),
    evaluations: solves.map(({ label, evaluations }) => `${label} ${evaluations.join('; ')}`),
  };
  dumpObserved('X7', observed);
  expect(observed).toEqual(pinned('X7'));
});

it('F6 a new lifetime at /list/0 with an equal value calls its flag in the Solve that binds it, and an unrelated write calls none', async () => {
  const { solves } = await observeFlagReadings(scenes['F6 replaced item'], ['/list/0']);
  const observed = solves.map(
    ({ label, calls, instances, flags }) =>
      `${label} /list/0 instance ${instances['/list/0']} flags ${flags['/list/0']} f calls ${calls.filter(({ name }) => name === 'f').map(({ value }) => value).join(',') || 'none'}`,
  );
  dumpObserved('F6', observed);
  expect(observed).toEqual(pinned('F6'));
});

it('F7 flag entries take their occurrence position among the equation entries of a Solve', async () => {
  const { solves } = await observeFlagReadings(scenes['X1 gated sibling']);
  const observed = solves.map(({ label, evaluations }) => `${label} ${evaluations.join('; ')}`);
  dumpObserved('F7', observed);
  expect(observed).toEqual(pinned('F7'));
});

/** Every string `visible`, `readOnly` or `disabled` under a `controls` object of a schema, by schema path. */
function findStringFlags(value: unknown, path = '#'): string[] {
  if (typeof value !== 'object' || value === null) return [];
  const found: string[] = [];
  for (const [key, member] of Object.entries(value)) {
    if (key === 'controls' && typeof member === 'object' && member !== null)
      for (const flag of ['visible', 'readOnly', 'disabled'])
        if (typeof Reflect.get(member, flag) === 'string') found.push(`${path}/controls/${flag}`);
    found.push(...findStringFlags(member, `${path}/${key}`));
  }
  return found;
}

{
  const facts = pinned<{ forms: number; withStringFlag: string[] }>('F8');
  it(`${facts?.withStringFlag.length ? 'refutes' : 'confirms'} the reading: F8 the ${facts?.forms} importable forms of scheduleEquivalence hold ${facts?.withStringFlag.length} with a string flag control`, () => {
    const forms: ProbeForm[] = [
      ...generateCorpus(true),
      createDiscoveryRing(20),
      createDiscoveryRing(33),
      heldLoopDiscovery,
      ...shapeCoverage.map(({ form }) => form),
      ...gateCallForms,
    ];
    const observed = {
      forms: forms.length,
      withStringFlag: forms.flatMap(({ name, schema }) => {
        const flags = findStringFlags(schema);
        return flags.length ? [`${name}: ${flags.join(', ')}`] : [];
      }),
    };
    dumpObserved('F8', observed);
    expect(observed).toEqual(facts);
  });
}

/** The last line of a list, without its step label. */
const readFinal = (lines: readonly string[]) => lines[lines.length - 1].replace(/^[^|]*\| /, '').replace(/^\S+( \S+)*? value /, 'value ');

describe('the proof review scenes: the final state against a fresh load of the final data', () => {
  const reviewScenes = createFlagReviewScenes();
  for (const [key, scene] of Object.entries(reviewScenes)) {
    const facts = pinned<{ final: string; fresh: string }>(key);
    const title =
      facts?.final === facts?.fresh
        ? `confirms the reading: ${key} ends equal to a fresh load: ${facts?.final}`
        : `refutes the reading: ${key} ends with ${facts?.final}, a fresh load gives ${facts?.fresh}`;
    it(title, async () => {
      thrown.length = 0;
      const run = await observeFlagReadings(scene, scene.watched);
      const runThrown = thrown.splice(0);
      const fresh = await observeFlagReadings(
        {
          name: `${key} fresh`,
          mount: () => scene.mountFresh?.(run.value) ?? mountForm(scene.schema, run.value, createFlagContext()),
          steps: [],
        },
        scene.watched,
      );
      const observed = {
        solves: readSolveLines(run.solves, scene.watched),
        layouts: run.solves.map(({ label, layouts }) => `${label} ${layouts.length} layouts${scene.layoutPaths ? `: ${layouts.map((line, index) => `[${index + 1}] ${line}`).join(' ')}` : ''}`),
        steps: run.steps,
        values: run.values,
        thrown: runThrown,
        freshThrown: [...thrown],
        freshSolves: readSolveLines(fresh.solves, scene.watched),
        final: `${readFinal(run.steps)} | ${readFinal(run.values)}`,
        fresh: `${readFinal(fresh.steps)} | ${readFinal(fresh.values)}`,
      };
      dumpObserved(key, observed);
      expect(observed).toEqual(facts);
    });
  }
});

/**
 * A decision compares a consumed fact by identity (decisions.md, flags): `h` reads the derived
 * object `d`, rebuilt with equal content by a write to `s`, and `i` reads the object `o`, which no
 * write touches; the first write after the load also hands `i` a new `o`, so the second write is
 * the one where `i` keeps its reading. `events` records the deliveries of each step after its marker.
 */
const createRebuiltObjectScene = (events: string[]) => {
  const watched = ['/d', '/h', '/i', '/o'];
  const mark = ([label, run]: CorpusStep): CorpusStep => [label, (root) => (events.push(`${label}:`), run(root))];
  return {
    name: 'a flag reading an object rebuilt with equal content',
    watched,
    mount: () => {
      const root = mountForm(
        {
          type: 'object',
          properties: {
            s: { type: 'string' },
            d: { type: 'object', properties: { k: { type: 'number' } }, controls: { derived: '../s !== "" ? { k: 1 } : { k: 1 }' } },
            o: { type: 'object', properties: { k: { type: 'number' } } },
            h: { type: 'string', controls: { visible: '@.f(../d)' } },
            i: { type: 'string', controls: { visible: '@.k(../o)' } },
          },
        },
        { s: '', o: { k: 2 } },
        createFlagContext(),
      );
      for (const pointer of watched)
        requireAt(root, pointer).subscribe((event?: unknown) => {
          events.push(`${pointer} ${String(Reflect.get(Object(event), 'type'))}`);
        });
      return root;
    },
    steps: [mark(writeAt('/s', 'a')), mark(writeAt('/s', 'b'))],
  };
};

it('a flag whose reading is a derived object rebuilt with equal content is evaluated again in that operation, a flag whose reading is the same object is not, and no flag, value or event changes', async () => {
  const events: string[] = [];
  const { solves, steps, values } = await observeFlagReadings(createRebuiltObjectScene(events), ['/d', '/h', '/i', '/o']);
  const observed = { solves: readSolveLines(solves, ['/h', '/i']), steps, values, events };
  dumpObserved('rebuilt object', observed);
  expect(observed).toEqual(pinned('rebuilt object'));
});
