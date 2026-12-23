import { isDeepStrictEqual } from 'node:util';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { readTypedPath } from '../../../../../structures/state/utils/address/readTypedPath';
import { failSettlement } from '../../../utils/errors/failSettlement';
import type * as vacated from '../../../utils/instances/dropVacatedOriginals';
import { compactJournal } from '../../../utils/journal/compactJournal';
import { createSettlementWork } from '../createSettlementWork';
import { operate } from '../operate';
import {
  captureForm,
  copyWork,
  listFormDifferences,
} from './fixtures/captureForm';
import { compileForm, createEngineState } from './fixtures/createEngineState';

/**
 * Where the settlement is made to fail: before it publishes for the nth time, or at its very end. A limit can end a settlement
 * at any of these points, and only some of them can be reached with the forms the engine serves.
 */
const failure = vi.hoisted(() => ({
  at: undefined as number | 'end' | undefined,
  publications: 0,
  /** Whether the journal is shortened before every publication, as a settlement of many waves does now and then. */
  isCompacting: false,
}));
const spend = (state: State) => failSettlement(state, 'waveLimit');
vi.mock('../../../wave/utils/publish/publishWave', async (load) => {
  const actual = await load<{ publishWave: (state: State) => void }>();
  return {
    publishWave: (state: State) => {
      if (failure.isCompacting) compactJournal(state);
      if (failure.at === failure.publications++) spend(state);
      actual.publishWave(state);
    },
  };
});
vi.mock('../../../utils/instances/dropVacatedOriginals', async (load) => {
  const actual = await load<typeof vacated>();
  return {
    dropVacatedOriginals: (state: State) => {
      if (failure.at === 'end') spend(state);
      actual.dropVacatedOriginals(state);
    },
  };
});

const NUMBER = { type: 'number' };
const ROW = {
  type: 'object',
  properties: {
    a: { type: 'number', default: 1 },
    b: {
      type: 'number',
      controls: { derived: '(../a ?? 0) + (../../../t ?? 0)' },
    },
    sub: { type: 'array', items: NUMBER },
  },
};
/** One form per mechanism that keeps something between inputs. */
const FORMS: Record<string, Parameters<typeof compileForm>[0]> = {
  'defaults, flags and context': {
    type: 'object',
    required: ['a'],
    properties: {
      a: { type: 'number', default: 1 },
      b: { type: 'number', controls: { derived: '../a * (@.scale ?? 1)' } },
      c: {
        type: 'string',
        controls: { visible: '(../a ?? 0) > 1', readOnly: '@.scale === 2' },
      },
      d: {
        type: 'object',
        properties: {
          e: { type: 'boolean', default: true },
          f: { type: 'string' },
        },
      },
      broken: {
        type: 'number',
        controls: { derived: '../a === 2 ? missing.name : 1' },
      },
    },
  },
  'items read from outside': {
    type: 'object',
    properties: {
      t: { type: 'number', default: 5 },
      first: {
        type: 'number',
        controls: { derived: '(../rows/0/a ?? 0) + 1' },
      },
      deep: {
        type: 'number',
        controls: { derived: '(../rows/1/sub/0 ?? 0) + 1' },
      },
      rows: { type: 'array', items: ROW },
    },
  },
  'a tuple': {
    type: 'object',
    properties: {
      tags: {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'string', default: 'p' }],
        items: { type: 'number', default: 0 },
      },
    },
  },
  'tuple rows with other fields': {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        prefixItems: [{ type: 'object', properties: { a: NUMBER } }],
        items: {
          type: 'object',
          properties: { k: NUMBER, sub: { type: 'array', items: NUMBER } },
        },
      },
    },
  },
  'inject handlers': {
    type: 'object',
    properties: {
      t: {
        type: 'number',
        default: 3,
        controls: {
          inject: (value: unknown) => ({ '../rows/1/a': value, '../u': 'x' }),
        },
      },
      u: {
        type: 'string',
        controls: {
          inject: () => {
            throw new Error('handler');
          },
        },
      },
      rows: { type: 'array', items: ROW },
    },
  },
  'a handler that writes a list': {
    type: 'object',
    properties: {
      t: {
        type: 'number',
        controls: {
          inject: (value: unknown) => ({ '../rows': [{ a: value }, { a: 1 }] }),
        },
      },
      rows: { type: 'array', items: ROW },
    },
  },
  'gated fields': {
    type: 'object',
    properties: {
      on: NUMBER,
      g: { type: 'string', default: 'd', controls: { active: '../on === 2' } },
      o: {
        type: 'object',
        controls: { active: '../on === 2' },
        properties: {
          p: { type: 'number', default: 1 },
          q: { type: 'string' },
        },
      },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            a: {
              type: 'number',
              default: 1,
              controls: { active: '../k === 2' },
            },
            k: NUMBER,
          },
        },
      },
    },
  },
  'fields of changing type': {
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: {},
    oneOf: [
      {
        type: 'object',
        properties: {
          kind: { type: 'number', const: 0 },
          v: { type: 'string', default: 'x' },
        },
      },
      {
        type: 'object',
        properties: {
          kind: { type: 'number', const: 2 },
          v: { type: 'number', default: 1 },
        },
      },
    ],
  },
  'a calculated recursion': {
    type: 'object',
    properties: {
      kids: { type: 'array', items: { $ref: '#' } },
      v: NUMBER,
      below: { type: 'number', controls: { derived: '(../v ?? 0) + 1' } },
    },
  },
  'a recursion with handlers': {
    type: 'object',
    $defs: {
      node: {
        type: 'object',
        properties: {
          v: {
            type: 'number',
            controls: {
              inject: (value: unknown) =>
                value === 2 ? { '../w': 2 } : undefined,
            },
          },
          w: NUMBER,
          kids: {
            type: 'array',
            items: {
              type: 'object',
              properties: { next: { $ref: '#/$defs/node' } },
            },
          },
        },
      },
    },
    properties: { tree: { $ref: '#/$defs/node' } },
  },
};
const LOADS: readonly unknown[] = [
  undefined,
  {
    a: 2,
    d: { f: 'x' },
    t: 2,
    on: 2,
    kind: 4,
    v: [1, 2],
    rows: [
      { a: 4, sub: [1] },
      { k: 2, extra: 1 },
    ],
    tags: ['q', 'r', 1],
    tree: { v: 2, kids: [{ next: { v: 2 } }, { next: { v: 1 } }] },
    kids: [{ v: 2 }, { kids: [{ v: 1 }] }],
  },
  {
    on: 0,
    kind: 3,
    b: 6,
    v: { p: 1, extra: 2 },
    next: { v: 1, next: { v: 2 } },
    rows: [{ b: 8 }],
    tags: ['q'],
    kids: [{ v: 1 }],
    tree: { kids: [{ next: { kids: [{ next: { v: 2 } }] } }] },
  },
];
const VALUES: readonly unknown[] = [
  undefined,
  0,
  2,
  3,
  4,
  '',
  'x',
  { a: 2, k: 2 },
  { a: 4, sub: [1, 2], extra: 1 },
  { v: 2, kids: [{ v: 2 }, { next: { v: 2 } }] },
  { v: 3, next: { v: 4 } },
  { p: 3 },
  [1],
  [{ a: 7 }, { k: 2 }, { v: 2 }],
];
const CONTEXTS: readonly unknown[] = [{ scale: 1 }, { scale: 2 }, { scale: 3 }];

function createRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
}
const pick = <Item>(list: readonly Item[], random: () => number): Item =>
  list[Math.floor(random() * list.length)]!;

/** Draw one input on what the form shows now; targets are addresses, so another form takes the same input. */
function drawInput(
  { state }: EngineState,
  random: () => number,
): OperationInput {
  const live = state!.kind.flatMap((kind, id) =>
    state!.live[id] && kind <= ARRAY ? [id] : [],
  );
  const draw = random();
  if (draw < 0.08)
    return {
      kind: 'load',
      scope: 'formReset',
      value: pick(LOADS, random),
      context: random() < 0.5 ? pick(CONTEXTS, random) : undefined,
    };
  if (draw < 0.16) return { kind: 'context', value: pick(CONTEXTS, random) };
  const id = pick(live, random);
  const target = { segments: readTypedPath(state!, id) };
  if (draw < 0.22) return { kind: 'reset', target };
  const arrays = live.filter(
    (each) =>
      state!.kind[each] === ARRAY &&
      state!.template[each].template[state!.local[each]] !== null,
  );
  if (draw < 0.55 && arrays.length) {
    const array = pick(arrays, random);
    const index = Math.floor(random() * (state!.members[array] + 1));
    const value = pick(VALUES, random);
    const kind = pick(
      ['push', 'pop', 'insert', 'remove', 'update', 'clear'] as const,
      random,
    );
    return {
      kind: 'array',
      target: { segments: readTypedPath(state!, array) },
      verb: { kind, index, value },
    };
  }
  const isMerge = state!.kind[id] === OBJECT && random() < 0.5;
  return {
    kind: 'write',
    target,
    mode: isMerge ? 'merge' : 'replace',
    origin: 'call',
    value: pick(VALUES, random),
  };
}

const SERVICES = { context: { scale: 1 }, initialData: undefined };

/** Mount a form. */
function mount(
  compiled: ReturnType<typeof compileForm>,
  value: unknown,
): EngineState {
  const engineState = createEngineState(compiled);
  operate(engineState, SERVICES, { kind: 'load', scope: 'mount', value });
  return engineState;
}
const run = (engineState: EngineState, input: OperationInput) =>
  operate(engineState, SERVICES, input);
/** What an outsider reads after an operation. */
const readForm = ({ readings, context, inactive }: EngineState) => ({
  readings,
  context,
  inactive: inactive && [...inactive.owners],
});

beforeEach(() => {
  failure.at = undefined;
  failure.isCompacting = false;
});

describe('an input that settles', () => {
  it.each(Object.entries(FORMS))(
    'leaves nothing to do in a form with %s',
    (_, schema) => {
      const compiled = compileForm(schema);
      const atRest = copyWork({ work: createSettlementWork([]) });
      for (const [seed, load] of LOADS.entries()) {
        const random = createRandom(seed + 1);
        const form = mount(compiled, load);
        for (let step = 0; step < 100; step++) {
          expect(copyWork(form.state!), 'step ' + step).toStrictEqual(atRest);
          run(form, drawInput(form, random));
        }
      }
    },
  );
});

describe('an input that cannot settle', () => {
  it.each(
    Object.entries(FORMS).flatMap(([title, schema]) => [
      [title, schema, false] as const,
      [title + ' and a shortened journal', schema, true] as const,
    ]),
  )(
    'leaves a form with %s as it was, and the next input starts from there',
    (_, schema, isCompacting) => {
      failure.isCompacting = isCompacting;
      const compiled = compileForm(schema);
      let discarded = 0;
      for (const [seed, load] of LOADS.entries())
        for (const at of [0, 1, 2, 3, 'end'] as const) {
          const random = createRandom(
            seed * 7 + Number(at === 'end' ? 4 : at) + 1,
          );
          const tested = mount(compiled, load);
          const untouched = mount(compiled, load);
          for (let step = 0; step < 40; step++) {
            const refused = drawInput(tested, random);
            const before = captureForm(tested);
            failure.at = at;
            failure.publications = 0;
            const outcome = run(tested, refused);
            failure.at = undefined;
            if (
              outcome.kind === 'settled' &&
              outcome.reports.at(-1)?.kind === 'budget'
            ) {
              discarded++;
              expect(outcome).toMatchObject({
                kind: 'settled',
                boundary: 'none',
                departures: [],
                arrivals: [],
                reloads: [],
                relocations: [],
                readingChanges: [],
                sourceChanges: [],
                interactionResets: undefined,
              });
              expect(
                outcome.reports.filter(({ kind }) => kind === 'budget'),
              ).toHaveLength(1);
              expect(
                listFormDifferences(tested, before, isDeepStrictEqual),
                'step ' + step + ' ' + JSON.stringify(refused),
              ).toStrictEqual([]);
            } else run(untouched, refused);
            const next = drawInput(tested, random);
            const results = [run(tested, next), run(untouched, next)];
            expect(
              isDeepStrictEqual(results[0], results[1]) &&
                isDeepStrictEqual(readForm(tested), readForm(untouched)),
              'step ' + step + ' ' + JSON.stringify(next),
            ).toBe(true);
          }
        }
      expect(discarded).toBeGreaterThan(100);
    },
    60_000,
  );

  it('leaves no form when the first load fails, and the next input is the first one', () => {
    const compiled = compileForm(FORMS['inject handlers']!);
    const tested = createEngineState(compiled);
    failure.at = 'end';
    failure.publications = 0;
    const outcome = operate(tested, SERVICES, {
      kind: 'load',
      scope: 'mount',
      value: LOADS[1],
      context: { scale: 3 },
    });
    failure.at = undefined;
    expect(outcome).toMatchObject({
      kind: 'settled',
      boundary: 'none',
      arrivals: [],
    });
    // The handler that threw is reported before the budget error.
    expect(
      (outcome as SettledOutcome).reports.map(({ kind }) => kind),
    ).toStrictEqual(['failure', 'budget']);
    expect(tested).toStrictEqual({
      ...createEngineState(compiled),
      context: SERVICES.context,
    });
    expect(
      isDeepStrictEqual(
        run(tested, {
          kind: 'write',
          target: { segments: ['t'] },
          mode: 'replace',
          origin: 'call',
          value: 8,
        }),
        run(createEngineState(compiled), {
          kind: 'write',
          target: { segments: ['t'] },
          mode: 'replace',
          origin: 'call',
          value: 8,
        }),
      ),
    ).toBe(true);
    expect(tested.readings[0]?.output).toMatchObject({ t: 8 });
  });

  it('keeps the rules that threw, which run again in the next input', () => {
    const form = mount(compileForm(FORMS['defaults, flags and context']!), {
      a: 2,
    });
    const before = captureForm(form);
    expect(form.state!.pending.size).toBeGreaterThan(0);
    failure.at = 'end';
    failure.publications = 0;
    run(form, {
      kind: 'write',
      target: { segments: ['a'] },
      mode: 'replace',
      origin: 'call',
      value: 3,
    });
    failure.at = undefined;
    expect(listFormDifferences(form, before, isDeepStrictEqual)).toStrictEqual(
      [],
    );
  });

  it('names the target of a discarded write and the value its input element showed', () => {
    const form = mount(
      compileForm(FORMS['items read from outside']!),
      LOADS[1],
    );
    const update = vi.fn(() => ({ a: 9 }));
    failure.at = 0;
    failure.publications = 0;
    const segments = ['rows', 0];
    expect(
      run(form, {
        kind: 'update',
        target: { segments },
        mode: 'merge',
        origin: 'input',
        update,
      }),
    ).toMatchObject({
      touches: [{ segments, isWhole: false, writer: 'caller' }],
      emission: { value: { a: 9 } },
    });
    expect(update).toHaveBeenCalledOnce();
  });

  it('answers the kept length for an item that was not added', () => {
    const form = mount(
      compileForm(FORMS['items read from outside']!),
      LOADS[1],
    );
    failure.at = 0;
    failure.publications = 0;
    const target = { segments: ['rows'] };
    expect(
      run(form, { kind: 'array', target, verb: { kind: 'push', value: {} } }),
    ).toMatchObject({ touches: [], verbResult: { value: 2 } });
  });

  it('forgets an added row that contains itself without end', () => {
    const form = mount(
      compileForm({
        type: 'object',
        $defs: {
          node: {
            type: 'object',
            properties: { v: NUMBER, next: { $ref: '#/$defs/node' } },
          },
        },
        properties: {
          rows: { type: 'array', items: { $ref: '#/$defs/node' } },
          memo: NUMBER,
        },
      }),
      { memo: 1 },
    );
    const before = captureForm(form);
    expect(
      run(form, {
        kind: 'array',
        target: { segments: ['rows'] },
        verb: { kind: 'push', value: { v: 1 } },
      }),
    ).toMatchObject({ boundary: 'none', reports: [{ phase: 'structure' }] });
    expect(listFormDifferences(form, before, isDeepStrictEqual)).toStrictEqual(
      [],
    );
    run(form, {
      kind: 'write',
      target: { segments: ['memo'] },
      mode: 'replace',
      origin: 'call',
      value: 2,
    });
    expect(form.readings[0]?.output).toStrictEqual({ memo: 2 });
  });

  it('starts the next input from the form before a growing cycle', () => {
    const form = mount(
      compileForm({
        type: 'object',
        properties: {
          x: { type: 'number', controls: { derived: '../y + 1' } },
          y: { type: 'number', controls: { derived: '../x + 1' } },
          memo: NUMBER,
        },
      }),
      { x: 1, y: 1, memo: 0 },
    );
    const write = (value: unknown): OperationInput => ({
      kind: 'write',
      target: { segments: [] },
      mode: 'merge',
      origin: 'call',
      value,
    });
    expect(run(form, write({ x: 5, memo: 9 }))).toMatchObject({
      boundary: 'none',
      reports: [{ kind: 'budget', participants: [{ path: '/y' }] }],
    });
    expect(form.readings[0]?.output).toStrictEqual({ x: 1, y: 1, memo: 0 });
    run(form, write({ memo: 7 }));
    expect(form.readings[0]?.output).toStrictEqual({ x: 1, y: 1, memo: 7 });
  });
});
