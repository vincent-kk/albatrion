// Design 4 section 5 scene d: the closing payload. In every Solve of corpus K the view's map
// `terminalSources` holds exactly the payload of each live reading with `terminalSource`, by
// slot; on facts s2c the committed readings differ from a fresh Solve only by that member; the
// host's committed source after the close and the reviewer's closing scenes are pinned.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { observeFixedPoint } from './fixtures/fixedPoint/observeFixedPoint';
import { createTerminalScenes } from './fixtures/terminal/createTerminalScenes';
import {
  type TerminalObservation,
  observeTerminal,
} from './fixtures/terminal/observeTerminal';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Each judgment of a working write: address, staged payload, earlier writes of the step, verdict. */
const misfitJudgments = vi.hoisted((): string[] => []);

vi.mock(
  '../../settle/operation/utils/writes/readWorkingMisfit',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/operation/utils/writes/readWorkingMisfit')
      >();
    const readWorkingMisfit: typeof actual.readWorkingMisfit = (
      step,
      source,
    ) => {
      const isMisfit = actual.readWorkingMisfit(step, source);
      const field =
        source.instance === undefined
          ? undefined
          : step.baseline.fields.get(source.instance);
      misfitJudgments.push(
        `/${source.path.join('/')} staged ${field?.terminalSource ? JSON.stringify(field.terminalSource.value) : 'absent'}, ${step.applied.length} earlier, ${isMisfit ? 'misfit' : 'fits'}`,
      );
      return isMisfit;
    };
    return { ...actual, readWorkingMisfit };
  },
);

/** Entries compared over corpus K, pinned so that a shrinking corpus is visible. */
const ENTRIES_COMPARED = 2;

/** Name of the facts scene whose host closes to terminal. */
const S2C = 'facts s2c branch closes to terminal and reopens';

const corpus = createCorpus();
const observations = new Map<string, Promise<TerminalObservation>>();

/** Run one scene once, sampling `/c`; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeTerminal(scene, { sampled: ['/c'] });
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('the view map of staged payloads against the live readings', () => {
  for (const scene of [...corpus, ...createTerminalScenes()])
    it(`terminalSources equals the readings' payloads by slot in ${scene.name}`, async () => {
      expect((await observe(scene)).differences).toEqual([]);
    });
});

it('compares the staged payloads of every Solve of the corpus', async () => {
  let entries = 0;
  for (const scene of corpus) entries += (await observe(scene)).entries;
  expect(entries).toBe(ENTRIES_COMPARED);
});

it('finds the committed s2c readings equal to a fresh Solve once terminalSource is set aside', async () => {
  const scene = corpus.find(({ name }) => name === S2C)!;
  const { differences } = await observeFixedPoint(scene);
  expect(differences.filter((line) => !/ terminalSource: /.test(line))).toEqual(
    [],
  );
  expect(differences).toHaveLength(2);
});

it('pins the working-misfit judgments of the second write to a closing host', async () => {
  const judged: Record<string, string[]> = {};
  for (const scene of createTerminalScenes().slice(0, 2)) {
    misfitJudgments.length = 0;
    await observeTerminal(scene);
    judged[scene.name] = [...misfitJudgments];
  }
  // The write to /c is judged with the host's payload staged and one earlier write in the step,
  // the branch of readWorkingMisfit that reads the reading's terminalSource.
  const sequence = [
    '/on staged absent, 0 earlier, fits',
    '/other staged absent, 0 earlier, fits',
    '/c staged {"k":"a"}, 1 earlier, fits',
  ];
  expect(judged).toEqual({
    'terminal second write fits the closing host': sequence,
    'terminal second write is a misfit of the closing host': sequence,
  });
});

describe('what the closing host holds per Solve and per operation', () => {
  for (const scene of [
    corpus.find(({ name }) => name === S2C)!,
    ...createTerminalScenes(),
  ])
    it(`pins /c in ${scene.name}`, async () => {
      expect((await observe(scene)).samples).toEqual(SAMPLES[scene.name]);
    });
});

/** Staged payload and liveness per Solve, committed source and reading per operation. */
const SAMPLES: Readonly<Record<string, readonly string[]>> = {
  'facts s2c branch closes to terminal and reopens': [
    'load solve 1 /c live, strategy branch, staged absent',
    'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
    'load inactiveValues []',
    '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
    '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
    '1 /on <- true inactiveValues []',
    '2 /on <- false solve 1 /c live, strategy branch, staged absent',
    '2 /on <- false operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
    '2 /on <- false inactiveValues []',
    '3 /c/k <- "b" when mounted solve 1 /c live, strategy branch, staged absent',
    '3 /c/k <- "b" when mounted operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"b"}',
    '3 /c/k <- "b" when mounted inactiveValues []',
    '4 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"b"}}',
    '4 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource {"value":{"k":"b"}} output {"k":"b"}',
    '4 /on <- true inactiveValues []',
    '5 /c <- {"k":"c","q":1} solve 1 /c live, strategy terminal, staged absent',
    '5 /c <- {"k":"c","q":1} operation 1 /c source {"storage":"whole","value":{"k":"c","q":1}}, committed terminal terminalSource absent output {"k":"c","q":1}',
    '5 /c <- {"k":"c","q":1} inactiveValues []',
    '6 /on <- false solve 1 /c live, strategy branch, staged absent',
    '6 /on <- false operation 1 /c source {"storage":"split","rawContainer":"object","object":{"q":1}}, committed branch terminalSource absent output {"k":"c","q":1}',
    '6 /on <- false inactiveValues []',
  ],
  'terminal second write fits the closing host': [
    'load solve 1 /c live, strategy branch, staged absent',
    'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
    'load inactiveValues []',
    '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
    '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":{"k":"z"}}',
    '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"z"}}, committed terminal terminalSource {"value":{"k":"z"}} output {"k":"z"}',
    '1 /on <- true inactiveValues []',
  ],
  'terminal second write is a misfit of the closing host': [
    'load solve 1 /c live, strategy branch, staged absent',
    'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
    'load inactiveValues []',
    '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
    '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":"text"}, misfit',
    '1 /on <- true operation 1 /c source {"storage":"whole","value":"text"}, committed terminal misfit terminalSource {"value":"text"} output absent',
    '1 /on <- true inactiveValues []',
  ],
  'terminal host closes, then departs in the same operation': [
    'load solve 1 /c live, strategy branch, staged absent',
    'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
    'load inactiveValues []',
    '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
    '1 /on <- true solve 2 /c not live',
    '1 /on <- true operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed absent',
    '1 /on <- true inactiveValues [{"path":"/c/k","value":"a"}]',
  ],
};
