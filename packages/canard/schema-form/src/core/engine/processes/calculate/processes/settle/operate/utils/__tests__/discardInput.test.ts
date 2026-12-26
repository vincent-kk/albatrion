import { isDeepStrictEqual } from 'node:util';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import { failSettlement } from '../../../utils/errors/failSettlement';
import type * as wave from '../../../wave';
import { createSettlementWork } from '../createSettlementWork';
import { operate } from '../operate';
import {
  captureForm,
  copyWork,
  listFormDifferences,
} from '../../../../../__tests__/fixtures/captureForm';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import {
  FORMS,
  LOADS,
  NUMBER,
  SERVICES,
  createRandom,
  drawInput,
  mount,
  run,
} from './fixtures/drawnInputs';

/**
 * Where the settlement is made to fail: before it publishes for the nth time, or at its very end. A limit can end a settlement
 * at any of these points, and only some of them can be reached with the forms the engine serves.
 */
const failure = vi.hoisted(() => ({
  at: undefined as number | 'end' | undefined,
  publications: 0,
}));
const spend = (state: State) => failSettlement(state, 'waveLimit');
vi.mock('../../../wave/utils/publish/publishWave', async (load) => {
  const actual = await load<{ publishWave: (state: State) => void }>();
  return {
    publishWave: (state: State) => {
      if (failure.at === failure.publications++) spend(state);
      actual.publishWave(state);
    },
  };
});
vi.mock('../../../wave', async (load) => {
  const actual = await load<typeof wave>();
  return {
    ...actual,
    settleWaves: (state: State) => {
      actual.settleWaves(state);
      if (failure.at === 'end') spend(state);
    },
  };
});

/** What an outsider reads after an operation. */
const readForm = ({ readings, context, inactive }: EngineState) => ({
  readings,
  context,
  inactive: inactive && [...inactive.owners],
});

beforeEach(() => {
  failure.at = undefined;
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

  /** `d` shows a number while `on` is 2 and a list while it is 1, so the number holds a source only the list has rows for. */
  it.each([
    ['an empty list, then an empty object', [], {}],
    ['a list with a row, then an object with a key', [3], { k: 1 }],
    ['an empty list, then a number', [], 4],
  ])(
    'leaves nothing to do where a number appears with %s',
    (_, first, second) => {
      const declare = (on: number, d: object) => ({
        controls: { active: `/on === ${on}` },
        properties: { d },
      });
      const form = mount(
        compileForm({
          type: 'object',
          properties: { on: NUMBER },
          allOf: [
            declare(1, { type: 'array', items: NUMBER }),
            declare(2, NUMBER),
          ],
        }),
        {},
      );
      const atRest = copyWork({ work: createSettlementWork([]) });
      for (const value of [
        { on: 2, d: first },
        { on: 1, d: second },
      ]) {
        run(form, {
          kind: 'write',
          target: { segments: [] },
          mode: 'merge',
          origin: 'call',
          value,
        });
        expect(copyWork(form.state!)).toStrictEqual(atRest);
        expect(form.readings.get(0)?.output).toStrictEqual({ on: value.on });
      }
    },
  );
});

describe('an input that cannot settle', () => {
  it.each(Object.entries(FORMS))(
    'leaves a form with %s as it was, and the next input starts from there',
    (_, schema) => {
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
    expect(tested.readings.get(0)?.output).toMatchObject({ t: 8 });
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
    expect(form.readings.get(0)?.output).toStrictEqual({ memo: 2 });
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
    expect(form.readings.get(0)?.output).toStrictEqual({ x: 1, y: 1, memo: 0 });
    run(form, write({ memo: 7 }));
    expect(form.readings.get(0)?.output).toStrictEqual({ x: 1, y: 1, memo: 7 });
  });
});
