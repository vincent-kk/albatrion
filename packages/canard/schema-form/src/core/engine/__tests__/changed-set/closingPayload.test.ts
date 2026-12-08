// Design 4 section 5 scene d: the closing payload. In every Solve of corpus K the view's map
// `terminalSources` holds exactly the payload of each live reading with `terminalSource`, by
// slot; on facts s2c the committed readings differ from a fresh Solve only by that member; the
// host's committed source after the close and the reviewer's closing scenes are pinned. Scene X
// pins the operation after the close with and without the committed payload; scene Y pins hosts
// whose reading could be kept across Solves and operations while carrying a payload; its probe
// wraps the view's one keep decision, `compareFieldReading`, wherever a held reading exists.
import { describe, expect, it, vi } from 'vitest';

import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusScene } from './fixtures/corpus/types';
import { requireAt, writeAt } from './fixtures/corpus/writeAt';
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

/** Each `compareFieldReading` decision whose held or built reading carries a payload, with its verdict. */
const keepDecisions = vi.hoisted((): string[] => []);

/** Every `compareFieldReading` decision with a held reading, by pointer, so that a probe that never runs is visible. */
const keepCalls = vi.hoisted((): string[] => []);

vi.mock(
  '../../settle/utils/readings/compareFieldReading',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/utils/readings/compareFieldReading')
      >();
    const compareFieldReading: typeof actual.compareFieldReading = (
      previous,
      reading,
      attachments,
    ) => {
      const unequal = actual.compareFieldReading(previous, reading, attachments);
      if (!previous) return unequal;
      const pointer = reading.context.dataPath || '/';
      const keeps = unequal.length === 0;
      keepCalls.push(`${pointer} ${keeps ? 'kept' : 'rebuilt'}`);
      if (previous.terminalSource || reading.terminalSource)
        keepDecisions.push(
          `${pointer} previous terminalSource ${previous.terminalSource ? JSON.stringify(previous.terminalSource.value) : 'absent'}, field terminalSource ${reading.terminalSource ? JSON.stringify(reading.terminalSource.value) : 'absent'}, ${keeps ? 'kept' : 'rebuilt'}`,
        );
      return unequal;
    };
    return { ...actual, compareFieldReading };
  },
);

/** Each judgment with whether the branch reading the committed `terminalSource` decided it. */
const misfitBranches = vi.hoisted((): string[] => []);

vi.mock(
  '../../settle/operation/utils/writes/readWorkingMisfit',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/operation/utils/writes/readWorkingMisfit')
      >();
    const { isWithinPath } = await import(
      '../../settle/utils/readings/isWithinPath'
    );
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
      // Mirrors the guards before and at the terminalSource branch of the judge.
      const takesTerminalBranch =
        field !== undefined &&
        step.applied.length > 0 &&
        !!field.terminalSource &&
        !step.applied.some(({ path }) => isWithinPath(path, source.path));
      misfitBranches.push(
        `/${source.path.join('/')} committed terminalSource ${field?.terminalSource ? JSON.stringify(field.terminalSource.value) : 'absent'}, ${step.applied.length} earlier, terminal branch ${takesTerminalBranch ? 'taken' : 'not taken'}, ${isMisfit ? 'misfit' : 'fits'}`,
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

/** The host of facts s2c, rebuilt here so the scenes below own their schema. */
const closingHost = {
  type: 'object',
  properties: { k: { type: 'string' } },
  allOf: [{ controls: { active: '../on' }, options: { terminal: true } }],
} as const;

/** What the third write of a next-operation scene leaves for a consumer and for the judge. */
interface NextOperationRecord {
  /** Committed reading of `/c` at the end of the operation before the last one. */
  readonly before: string;
  /** Probe samples of `/c` per Solve and per operation. */
  readonly samples: readonly string[];
  /** Judgments of the working writes, with the terminalSource branch. */
  readonly judgments: readonly string[];
  /** Event types delivered to `/c` and to the root during the third operation. */
  readonly events: readonly string[];
  /** Public values after the third operation. */
  readonly values: string;
  /** Map against readings differences over every Solve. */
  readonly differences: readonly string[];
}

/**
 * Scene X: load, close `/c` with `/on <- true`, optionally write `/other`, then write `/c`.
 * @param written - Value of the last write to `/c`
 * @param between - Whether the unrelated `/other <- 'y'` runs before the last write
 * @param injected - Whether the last operation is `/go <- true`, whose injection writes
 *   `/other <- 'z'` and then `/c` in one reaction step, so `/c` is judged after one earlier write
 * @returns What the last operation shows
 */
const runNextOperation = async (
  written: unknown,
  between: boolean,
  injected: boolean,
): Promise<NextOperationRecord> => {
  const events: string[] = [];
  let values = '';
  const scene: CorpusScene = {
    name: `next operation writes ${JSON.stringify(written)}${between ? ' after /other' : ''}${injected ? ' by injection' : ''}`,
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            go: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 'z', '../c': written } : {},
              },
            },
            c: closingHost,
            other: { type: 'string' },
          },
        },
        { on: false, c: { k: 'a' }, other: 'x' },
      ),
    steps: [
      writeAt('/on', true),
      ...(between ? [writeAt('/other', 'y')] : []),
      [
        injected ? '/go <- true' : `/c <- ${JSON.stringify(written)}`,
        (root) => {
          misfitBranches.length = 0;
          const host = requireAt(root, '/c');
          host.subscribe((event?: { type?: number }) =>
            events.push(`/c ${event?.type}`),
          );
          root.subscribe((event?: { type?: number }) =>
            events.push(`/ ${event?.type}`),
          );
          if (injected) requireAt(root, '/go').setValue(true);
          else host.setValue(written);
          values = `/c ${JSON.stringify(host.value)}, / ${JSON.stringify(root.value)}`;
        },
      ],
    ],
  };
  misfitBranches.length = 0;
  const { samples, differences } = await observeTerminal(scene, {
    sampled: ['/c'],
  });
  const last = between ? 3 : 2;
  return {
    before: samples
      .filter(
        (line) => line.startsWith(`${last - 1} `) && / operation /.test(line),
      )
      .join('; '),
    samples: samples.filter((line) => line.startsWith(`${last} `)),
    judgments: [...misfitBranches],
    events,
    values,
    differences,
  };
};

/**
 * What a consumer of the last operation observes: Solves run, committed source, reading and
 * output of `/c`, events and public values, with the step prefix, the committed payload and the
 * unrelated `/other` value set aside.
 * @param record - One recorded last operation
 * @returns The comparable part
 */
const readConsumerView = (record: NextOperationRecord) => ({
  samples: record.samples.map((line) =>
    line
      .replace(/^\d+ \S+ <- \S+ /, '')
      .replace(/ terminalSource \S+ output/, ' output'),
  ),
  events: record.events,
  values: record.values.replace(/"other":"\w"/, '"other":_'),
});

/** Scene X per variant: the last operation without and with the unrelated operation before it. */
const NEXT_OPERATION: Readonly<Record<string, unknown>> = {
  'equal to the payload': {
    direct: {
      before:
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      samples: [
        '2 /c <- {"k":"a"} operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
        '2 /c <- {"k":"a"} inactiveValues []',
      ],
      judgments: [
        '/c committed terminalSource {"k":"a"}, 0 earlier, terminal branch not taken, fits',
      ],
      events: [],
      values: '/c {"k":"a"}, / {"on":true,"c":{"k":"a"},"other":"x"}',
      differences: [],
    },
    after: {
      before:
        '2 /other <- "y" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      samples: [
        '3 /c <- {"k":"a"} operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
        '3 /c <- {"k":"a"} inactiveValues []',
      ],
      judgments: [
        '/c committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
      ],
      events: [],
      values: '/c {"k":"a"}, / {"on":true,"c":{"k":"a"},"other":"y"}',
      differences: [],
    },
  },
  'equal to the payload by injection': {
    direct: {
      before:
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      samples: [
        '2 /go <- true solve 1 /c live, strategy terminal, staged absent',
        '2 /go <- true solve 2 /c live, strategy terminal, staged absent',
        '2 /go <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
        '2 /go <- true inactiveValues []',
      ],
      judgments: [
        '/go committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/other committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/c committed terminalSource absent, 1 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196'],
      values: '/c {"k":"a"}, / {"on":true,"go":true,"c":{"k":"a"},"other":"z"}',
      differences: [],
    },
    after: {
      before:
        '2 /other <- "y" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      samples: [
        '3 /go <- true solve 1 /c live, strategy terminal, staged absent',
        '3 /go <- true solve 2 /c live, strategy terminal, staged absent',
        '3 /go <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
        '3 /go <- true inactiveValues []',
      ],
      judgments: [
        '/go committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/other committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/c committed terminalSource absent, 1 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196'],
      values: '/c {"k":"a"}, / {"on":true,"go":true,"c":{"k":"a"},"other":"z"}',
      differences: [],
    },
  },
  'another object': {
    direct: {
      before:
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      samples: [
        '2 /c <- {"k":"b"} solve 1 /c live, strategy terminal, staged absent',
        '2 /c <- {"k":"b"} operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource absent output {"k":"b"}',
        '2 /c <- {"k":"b"} inactiveValues []',
      ],
      judgments: [
        '/c committed terminalSource {"k":"a"}, 0 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8196'],
      values: '/c {"k":"b"}, / {"on":true,"c":{"k":"b"},"other":"x"}',
      differences: [],
    },
    after: {
      before:
        '2 /other <- "y" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      samples: [
        '3 /c <- {"k":"b"} solve 1 /c live, strategy terminal, staged absent',
        '3 /c <- {"k":"b"} operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource absent output {"k":"b"}',
        '3 /c <- {"k":"b"} inactiveValues []',
      ],
      judgments: [
        '/c committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8196'],
      values: '/c {"k":"b"}, / {"on":true,"c":{"k":"b"},"other":"y"}',
      differences: [],
    },
  },
  'another object by injection': {
    direct: {
      before:
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      samples: [
        '2 /go <- true solve 1 /c live, strategy terminal, staged absent',
        '2 /go <- true solve 2 /c live, strategy terminal, staged absent',
        '2 /go <- true operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource absent output {"k":"b"}',
        '2 /go <- true inactiveValues []',
      ],
      judgments: [
        '/go committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/other committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/c committed terminalSource absent, 1 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8196'],
      values: '/c {"k":"b"}, / {"on":true,"go":true,"c":{"k":"b"},"other":"z"}',
      differences: [],
    },
    after: {
      before:
        '2 /other <- "y" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      samples: [
        '3 /go <- true solve 1 /c live, strategy terminal, staged absent',
        '3 /go <- true solve 2 /c live, strategy terminal, staged absent',
        '3 /go <- true operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource absent output {"k":"b"}',
        '3 /go <- true inactiveValues []',
      ],
      judgments: [
        '/go committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/other committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/c committed terminalSource absent, 1 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8196'],
      values: '/c {"k":"b"}, / {"on":true,"go":true,"c":{"k":"b"},"other":"z"}',
      differences: [],
    },
  },
  'a misfit': {
    direct: {
      before:
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      samples: [
        '2 /c <- "text" solve 1 /c live, strategy terminal, staged absent, misfit',
        '2 /c <- "text" operation 1 /c source {"storage":"whole","value":"text"}, committed terminal misfit terminalSource absent output absent',
        '2 /c <- "text" inactiveValues []',
      ],
      judgments: [
        '/c committed terminalSource {"k":"a"}, 0 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8452'],
      values: '/c undefined, / {"on":true,"other":"x"}',
      differences: [],
    },
    after: {
      before:
        '2 /other <- "y" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      samples: [
        '3 /c <- "text" solve 1 /c live, strategy terminal, staged absent, misfit',
        '3 /c <- "text" operation 1 /c source {"storage":"whole","value":"text"}, committed terminal misfit terminalSource absent output absent',
        '3 /c <- "text" inactiveValues []',
      ],
      judgments: [
        '/c committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8452'],
      values: '/c undefined, / {"on":true,"other":"y"}',
      differences: [],
    },
  },
  'a misfit by injection': {
    direct: {
      before:
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      samples: [
        '2 /go <- true solve 1 /c live, strategy terminal, staged absent',
        '2 /go <- true solve 2 /c live, strategy terminal, staged absent, misfit',
        '2 /go <- true operation 1 /c source {"storage":"whole","value":"text"}, committed terminal misfit terminalSource absent output absent',
        '2 /go <- true inactiveValues []',
      ],
      judgments: [
        '/go committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/other committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/c committed terminalSource absent, 1 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8452'],
      values: '/c undefined, / {"on":true,"go":true,"other":"z"}',
      differences: [],
    },
    after: {
      before:
        '2 /other <- "y" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      samples: [
        '3 /go <- true solve 1 /c live, strategy terminal, staged absent',
        '3 /go <- true solve 2 /c live, strategy terminal, staged absent, misfit',
        '3 /go <- true operation 1 /c source {"storage":"whole","value":"text"}, committed terminal misfit terminalSource absent output absent',
        '3 /go <- true inactiveValues []',
      ],
      judgments: [
        '/go committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/other committed terminalSource absent, 0 earlier, terminal branch not taken, fits',
        '/c committed terminalSource absent, 1 earlier, terminal branch not taken, fits',
      ],
      events: ['/ 8196', '/c 8452'],
      values: '/c undefined, / {"on":true,"go":true,"other":"z"}',
      differences: [],
    },
  },
};

describe('scene X: the operation after the close writes the closing host', () => {
  const variants: readonly [string, unknown][] = [
    ['equal to the payload', { k: 'a' }],
    ['another object', { k: 'b' }],
    ['a misfit', 'text'],
  ];
  for (const [label, written] of variants)
    for (const injected of [false, true])
      it(`pins ${label}${injected ? ' by injection' : ''}, with and without the unrelated operation`, async () => {
        const direct = await runNextOperation(written, false, injected);
        const after = await runNextOperation(written, true, injected);
        expect({ direct, after }).toEqual(
          NEXT_OPERATION[`${label}${injected ? ' by injection' : ''}`],
        );
        expect(readConsumerView(direct)).toEqual(readConsumerView(after));
      });
});

/** Closes to terminal while `../on` holds, layered on any field. */
const closesOnOn = [
  { controls: { active: '../on' }, options: { terminal: true } },
] as const;

/**
 * Scene Y: terminal hosts closed in one Solve of an operation that has a later Solve, and kept
 * across later operations, so a kept reading could carry a payload the view map lacks.
 * @returns Scenes named for the host and the second Solve
 */
const createKeptReadingScenes = (): CorpusScene[] => [
  {
    name: 'kept object host, injection of an unrelated field after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: closingHost,
          },
        },
        { on: false, c: { k: 'a' } },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2), writeAt('/other', 3)],
  },
  {
    name: 'kept scalar host, injection of an unrelated field after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: { type: 'string', allOf: closesOnOn },
          },
        },
        { on: false, c: 'a' },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2), writeAt('/other', 3)],
  },
  {
    name: 'kept object host, a default opens after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../flag': true } : {},
              },
            },
            flag: { type: 'boolean' },
            d: {
              type: 'string',
              default: 'dd',
              controls: { active: '../flag' },
            },
            c: closingHost,
          },
        },
        { on: false, c: { k: 'a' } },
      ),
    steps: [writeAt('/on', true), writeAt('/d', 'e')],
  },
  {
    name: 'kept derived host, injection rewrites the derivation source after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../src': 'q' } : {},
              },
            },
            src: { type: 'string' },
            c: {
              ...closingHost,
              controls: { derived: '({ k: ../src })' },
            },
          },
        },
        { on: false, src: 'p' },
      ),
    steps: [
      writeAt('/on', true),
      writeAt('/src', 'r'),
      writeAt('/on', false),
      writeAt('/on', true),
    ],
  },
  {
    name: 'kept derived scalar host, injection rewrites the derivation source after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../src': 'q' } : {},
              },
            },
            src: { type: 'string' },
            c: {
              type: 'string',
              allOf: closesOnOn,
              controls: { derived: '../src' },
            },
          },
        },
        { on: false, src: 'p' },
      ),
    steps: [writeAt('/on', true), writeAt('/src', 'r')],
  },
  {
    name: 'opaque terminal written whole, then an injection and later operations',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            go: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../c': { k: 'b' }, '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: { type: 'object', options: { terminal: true } },
          },
        },
        { c: { k: 'a' } },
      ),
    steps: [
      writeAt('/c', { k: 'z' }),
      writeAt('/go', true),
      writeAt('/other', 2),
    ],
  },
  {
    name: 'kept array host, injection of an unrelated field after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1 } : {},
              },
            },
            other: { type: 'number' },
            c: { type: 'array', items: { type: 'string' }, allOf: closesOnOn },
          },
        },
        { on: false, c: ['a'] },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2), writeAt('/other', 3)],
  },
  {
    name: 'closing host receives an equal whole write by injection after the close',
    mount: () =>
      mountForm(
        {
          type: 'object',
          properties: {
            on: {
              type: 'boolean',
              controls: {
                injectTo: (value: unknown) =>
                  value === true ? { '../other': 1, '../c': { k: 'a' } } : {},
              },
            },
            other: { type: 'number' },
            c: closingHost,
          },
        },
        { on: false, c: { k: 'a' } },
      ),
    steps: [writeAt('/on', true), writeAt('/other', 2)],
  },
];

describe('scene Y: kept readings against the view map of staged payloads, keep decisions of compareFieldReading', () => {
  for (const scene of createKeptReadingScenes())
    it(`pins ${scene.name}`, async () => {
      keepDecisions.length = 0;
      keepCalls.length = 0;
      const { differences, entries, samples } = await observeTerminal(scene, {
        sampled: ['/c'],
      });
      expect({
        differences,
        entries,
        keeps: [...keepDecisions],
        calls: [...keepCalls],
        samples,
      }).toEqual(KEPT_READINGS[scene.name]);
    });
});

/** Scene Y per scene: map differences, entries compared, keep decisions and `/c` samples. */
const KEPT_READINGS: Readonly<Record<string, unknown>> = {
  'kept object host, injection of an unrelated field after the close': {
    differences: [],
    entries: 2,
    keeps: [
      '/c previous terminalSource absent, field terminalSource {"k":"a"}, rebuilt',
      '/c previous terminalSource {"k":"a"}, field terminalSource {"k":"a"}, kept',
      '/c previous terminalSource {"k":"a"}, field terminalSource absent, rebuilt',
    ],
    calls: [
      '/ rebuilt',
      '/on rebuilt',
      '/other kept',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
    ],
    samples: [
      'load solve 1 /c live, strategy branch, staged absent',
      'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
      'load inactiveValues []',
      '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      '1 /on <- true inactiveValues []',
      '2 /other <- 2 solve 1 /c live, strategy terminal, staged absent',
      '2 /other <- 2 operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      '2 /other <- 2 inactiveValues []',
      '3 /other <- 3 solve 1 /c live, strategy terminal, staged absent',
      '3 /other <- 3 operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      '3 /other <- 3 inactiveValues []',
    ],
  },
  'kept scalar host, injection of an unrelated field after the close': {
    differences: [],
    entries: 0,
    keeps: [],
    calls: [
      '/ rebuilt',
      '/on rebuilt',
      '/other kept',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
    ],
    samples: [
      'load solve 1 /c live, strategy terminal, staged absent',
      'load operation 1 /c source {"storage":"whole","value":"a"}, committed terminal terminalSource absent output "a"',
      'load inactiveValues []',
      '1 /on <- true solve 1 /c live, strategy terminal, staged absent',
      '1 /on <- true solve 2 /c live, strategy terminal, staged absent',
      '1 /on <- true operation 1 /c source {"storage":"whole","value":"a"}, committed terminal terminalSource absent output "a"',
      '1 /on <- true inactiveValues []',
      '2 /other <- 2 solve 1 /c live, strategy terminal, staged absent',
      '2 /other <- 2 operation 1 /c source {"storage":"whole","value":"a"}, committed terminal terminalSource absent output "a"',
      '2 /other <- 2 inactiveValues []',
      '3 /other <- 3 solve 1 /c live, strategy terminal, staged absent',
      '3 /other <- 3 operation 1 /c source {"storage":"whole","value":"a"}, committed terminal terminalSource absent output "a"',
      '3 /other <- 3 inactiveValues []',
    ],
  },
  'kept object host, a default opens after the close': {
    differences: [],
    entries: 3,
    keeps: [
      '/c previous terminalSource absent, field terminalSource {"k":"a"}, rebuilt',
      '/c previous terminalSource {"k":"a"}, field terminalSource {"k":"a"}, kept',
      '/c previous terminalSource {"k":"a"}, field terminalSource {"k":"a"}, kept',
      '/c previous terminalSource {"k":"a"}, field terminalSource absent, rebuilt',
    ],
    calls: [
      '/ rebuilt',
      '/on rebuilt',
      '/flag kept',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/flag rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/flag kept',
      '/d rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/flag kept',
      '/d rebuilt',
      '/c rebuilt',
    ],
    samples: [
      'load solve 1 /c live, strategy branch, staged absent',
      'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
      'load inactiveValues []',
      '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true solve 3 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      '1 /on <- true inactiveValues []',
      '2 /d <- "e" solve 1 /c live, strategy terminal, staged absent',
      '2 /d <- "e" operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      '2 /d <- "e" inactiveValues []',
    ],
  },
  'kept derived host, injection rewrites the derivation source after the close':
    {
      differences: [],
      entries: 4,
      keeps: [
        '/c previous terminalSource absent, field terminalSource {"k":"p"}, rebuilt',
        '/c previous terminalSource {"k":"p"}, field terminalSource {"k":"q"}, rebuilt',
        '/c previous terminalSource {"k":"q"}, field terminalSource absent, rebuilt',
        '/c previous terminalSource absent, field terminalSource {"k":"r"}, rebuilt',
        '/c previous terminalSource {"k":"r"}, field terminalSource {"k":"q"}, rebuilt',
      ],
      calls: [
        '/ rebuilt',
        '/on rebuilt',
        '/src kept',
        '/c rebuilt',
        '/ rebuilt',
        '/on kept',
        '/src rebuilt',
        '/c rebuilt',
        '/ rebuilt',
        '/on kept',
        '/src rebuilt',
        '/c rebuilt',
        '/ rebuilt',
        '/on rebuilt',
        '/src kept',
        '/c rebuilt',
        '/ rebuilt',
        '/on rebuilt',
        '/src kept',
        '/c rebuilt',
        '/ rebuilt',
        '/on kept',
        '/src rebuilt',
        '/c rebuilt',
      ],
      samples: [
        'load solve 1 /c live, strategy branch, staged absent',
        'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"p"}',
        'load inactiveValues []',
        '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"p"}}',
        '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":{"k":"q"}}',
        '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"q"}}, committed terminal terminalSource {"value":{"k":"q"}} output {"k":"q"}',
        '1 /on <- true inactiveValues []',
        '2 /src <- "r" solve 1 /c live, strategy terminal, staged absent',
        '2 /src <- "r" operation 1 /c source {"storage":"whole","value":{"k":"r"}}, committed terminal terminalSource absent output {"k":"r"}',
        '2 /src <- "r" inactiveValues []',
        '3 /on <- false solve 1 /c live, strategy branch, staged absent',
        '3 /on <- false operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"r"}',
        '3 /on <- false inactiveValues []',
        '4 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"r"}}',
        '4 /on <- true solve 2 /c live, strategy terminal, staged {"value":{"k":"q"}}',
        '4 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"q"}}, committed terminal terminalSource {"value":{"k":"q"}} output {"k":"q"}',
        '4 /on <- true inactiveValues []',
      ],
    },
  'kept derived scalar host, injection rewrites the derivation source after the close':
    {
      differences: [],
      entries: 0,
      keeps: [],
      calls: [
        '/ rebuilt',
        '/on rebuilt',
        '/src kept',
        '/c rebuilt',
        '/ rebuilt',
        '/on kept',
        '/src rebuilt',
        '/c rebuilt',
        '/ rebuilt',
        '/on kept',
        '/src rebuilt',
        '/c rebuilt',
      ],
      samples: [
        'load solve 1 /c live, strategy terminal, staged absent',
        'load operation 1 /c source {"storage":"whole","value":"p"}, committed terminal terminalSource absent output "p"',
        'load inactiveValues []',
        '1 /on <- true solve 1 /c live, strategy terminal, staged absent',
        '1 /on <- true solve 2 /c live, strategy terminal, staged absent',
        '1 /on <- true operation 1 /c source {"storage":"whole","value":"q"}, committed terminal terminalSource absent output "q"',
        '1 /on <- true inactiveValues []',
        '2 /src <- "r" solve 1 /c live, strategy terminal, staged absent',
        '2 /src <- "r" operation 1 /c source {"storage":"whole","value":"r"}, committed terminal terminalSource absent output "r"',
        '2 /src <- "r" inactiveValues []',
      ],
    },
  'opaque terminal written whole, then an injection and later operations': {
    differences: [],
    entries: 0,
    keeps: [],
    calls: [
      '/ rebuilt',
      '/go kept',
      '/other kept',
      '/c rebuilt',
      '/ rebuilt',
      '/go rebuilt',
      '/other kept',
      '/c kept',
      '/ rebuilt',
      '/go kept',
      '/other rebuilt',
      '/c rebuilt',
      '/ rebuilt',
      '/go kept',
      '/other rebuilt',
      '/c kept',
    ],
    samples: [
      'load solve 1 /c live, strategy terminal, staged absent',
      'load operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      'load inactiveValues []',
      '1 /c <- {"k":"z"} solve 1 /c live, strategy terminal, staged absent',
      '1 /c <- {"k":"z"} operation 1 /c source {"storage":"whole","value":{"k":"z"}}, committed terminal terminalSource absent output {"k":"z"}',
      '1 /c <- {"k":"z"} inactiveValues []',
      '2 /go <- true solve 1 /c live, strategy terminal, staged absent',
      '2 /go <- true solve 2 /c live, strategy terminal, staged absent',
      '2 /go <- true operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource absent output {"k":"b"}',
      '2 /go <- true inactiveValues []',
      '3 /other <- 2 solve 1 /c live, strategy terminal, staged absent',
      '3 /other <- 2 operation 1 /c source {"storage":"whole","value":{"k":"b"}}, committed terminal terminalSource absent output {"k":"b"}',
      '3 /other <- 2 inactiveValues []',
    ],
  },
  'kept array host, injection of an unrelated field after the close': {
    differences: [],
    entries: 2,
    keeps: [
      '/c previous terminalSource absent, field terminalSource ["a"], rebuilt',
      '/c previous terminalSource ["a"], field terminalSource ["a"], kept',
      '/c previous terminalSource ["a"], field terminalSource absent, rebuilt',
    ],
    calls: [
      '/ rebuilt',
      '/on rebuilt',
      '/other kept',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
    ],
    samples: [
      'load solve 1 /c live, strategy branch, staged absent',
      'load operation 1 /c source {"storage":"split","rawContainer":"array"}, committed branch terminalSource absent output ["a"]',
      'load inactiveValues []',
      '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":["a"]}',
      '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":["a"]}',
      '1 /on <- true operation 1 /c source {"storage":"whole","value":["a"]}, committed terminal terminalSource {"value":["a"]} output ["a"]',
      '1 /on <- true inactiveValues []',
      '2 /other <- 2 solve 1 /c live, strategy terminal, staged absent',
      '2 /other <- 2 operation 1 /c source {"storage":"whole","value":["a"]}, committed terminal terminalSource absent output ["a"]',
      '2 /other <- 2 inactiveValues []',
      '3 /other <- 3 solve 1 /c live, strategy terminal, staged absent',
      '3 /other <- 3 operation 1 /c source {"storage":"whole","value":["a"]}, committed terminal terminalSource absent output ["a"]',
      '3 /other <- 3 inactiveValues []',
    ],
  },
  'closing host receives an equal whole write by injection after the close': {
    differences: [],
    entries: 2,
    keeps: [
      '/c previous terminalSource absent, field terminalSource {"k":"a"}, rebuilt',
      '/c previous terminalSource {"k":"a"}, field terminalSource {"k":"a"}, kept',
      '/c previous terminalSource {"k":"a"}, field terminalSource absent, rebuilt',
    ],
    calls: [
      '/ rebuilt',
      '/on rebuilt',
      '/other kept',
      '/c rebuilt',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c kept',
      '/ rebuilt',
      '/on kept',
      '/other rebuilt',
      '/c rebuilt',
    ],
    samples: [
      'load solve 1 /c live, strategy branch, staged absent',
      'load operation 1 /c source {"storage":"split","rawContainer":"object","object":{}}, committed branch terminalSource absent output {"k":"a"}',
      'load inactiveValues []',
      '1 /on <- true solve 1 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true solve 2 /c live, strategy terminal, staged {"value":{"k":"a"}}',
      '1 /on <- true operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource {"value":{"k":"a"}} output {"k":"a"}',
      '1 /on <- true inactiveValues []',
      '2 /other <- 2 solve 1 /c live, strategy terminal, staged absent',
      '2 /other <- 2 operation 1 /c source {"storage":"whole","value":{"k":"a"}}, committed terminal terminalSource absent output {"k":"a"}',
      '2 /other <- 2 inactiveValues []',
    ],
  },
};
