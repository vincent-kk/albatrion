import { inspect, isDeepStrictEqual } from 'node:util';

import { isArray } from '@winglet/common-utils/filter';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../../__tests__/fixtures/captureForm';
import type { OperationInput } from '../../../../../../structures/contract/types/calculator';
import type { OperationOutcome } from '../../../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import { operate } from '../../operate';
import { createEngineState } from './createEngineState';
import type { RecordedInputs } from './recordInputs';
import { runCounted } from './stopInputs';

/** What decides every later input and reading of a form. */
const DECISIVE = [
  'stored',
  'solved',
  'published',
  'live',
  'key',
  'injectKey',
  'items',
  'members',
  'pos',
  'chain',
  'ownRows',
  'unplaced',
  'original',
] as const;

/** What stopping the inputs of one form found. */
export interface StoppedForm {
  /** The functions the inputs were stopped at, one entry per chosen call. */
  readonly stops: readonly string[];
  /** The differences of the first input that has any. */
  readonly differences: readonly string[];
}

/**
 * Give two forms the same inputs. One takes each at once; the other is stopped at chosen calls first, has to be what it
 * was before after every stop, and has to end as the first form does.
 * @param recorded - The compiled form and its inputs.
 * @param listStops - Chooses the calls to stop at, by their place in the calls the input with that number makes.
 * @returns The stops and the differences; without a difference the input was stopped at every chosen call.
 */
export function stopRecordedInputs(
  { compiled, context, inputs }: RecordedInputs,
  listStops: (calls: readonly string[], index: number) => readonly number[],
): StoppedForm {
  const run = (form: EngineState, input: OperationInput): OperationOutcome =>
    operate(form, { context, initialData: undefined }, input);
  const steady = createEngineState(compiled);
  let stopped = createEngineState(compiled);
  const stops: string[] = [];
  for (const [index, input] of inputs.entries()) {
    const isFirst = !steady.state;
    const expected = runCounted(() => run(steady, input), isFirst);
    const end = (
      when: string,
      differences: readonly string[],
    ): StoppedForm => ({
      stops,
      differences: differences.map(
        (line) => 'input ' + index + ' ' + when + ': ' + line,
      ),
    });
    const compare = (outcome: OperationOutcome | undefined): string[] => [
      ...(isDeepStrictEqual(outcome, expected.result) ? [] : ['outcome']),
      ...listStateDifferences(steady, stopped),
    ];
    let listLeft = keepForm(stopped);
    const stop = (at: number) => {
      const { calls, stoppedAt, result } = runCounted(
        () => run(stopped, input),
        isFirst,
        at,
      );
      const isChosen = expected.calls
        .slice(0, at + 1)
        .every((name, place) => name === calls[place]);
      if (!stoppedAt) return { isChosen, left: compare(result) };
      const left = result ? ['went on after the stop'] : listLeft();
      return { isChosen, stoppedAt, left };
    };
    for (const at of listStops(expected.calls, index)) {
      let attempt = stop(at);
      if (!attempt.isChosen && !attempt.left.length) {
        // A stopped input leaves keys listed and outputs to build in full, so the next one makes other calls. A form
        // that was never stopped makes the chosen one.
        stopped = createEngineState(compiled);
        for (const earlier of inputs.slice(0, index)) run(stopped, earlier);
        listLeft = keepForm(stopped);
        attempt = stop(at);
      }
      const { isChosen, stoppedAt, left } = attempt;
      if (left.length)
        return end(stoppedAt ? 'stopped at ' + stoppedAt : 'again', left);
      if (!isChosen || !stoppedAt)
        return end('at call ' + at, ['no stop at ' + expected.calls[at]]);
      stops.push(stoppedAt);
    }
    const differences = compare(run(stopped, input));
    if (differences.length) return end('again', differences);
  }
  return { stops, differences: [] };
}

/** Copy a form; the returned function lists what is no longer as it was. A form without a load has nothing to copy. */
function keepForm(form: EngineState): () => string[] {
  if (!form.state) return () => listLeftByFirstLoad(form);
  const before = captureForm(form);
  return () => listFormDifferences(form, before, isDeepStrictEqual);
}

/**
 * What a first load that was stopped left in a form that never settled. Opening a form sets the context of its mount
 * before the input begins, and the next load sets it again.
 */
function listLeftByFirstLoad(form: EngineState): string[] {
  const { context } = form;
  const unopened = { ...createEngineState(form.compiled), context };
  return (Object.keys(unopened) as (keyof EngineState)[]).filter(
    (name) => !isDeepStrictEqual(form[name], unopened[name]),
  );
}

/** Compare what decides the later inputs of two forms that took the same ones, and what an outsider reads of them. */
function listStateDifferences(
  steady: EngineState,
  stopped: EngineState,
): string[] {
  return [
    ...(isDeepStrictEqual(stopped.readings, steady.readings)
      ? []
      : ['readings']),
    ...listValueDifferences(steady, stopped),
  ];
}
/**
 * Compare what decides the later inputs of two forms that took the same ones.
 * @param steady - The form that took them at once.
 * @param stopped - The form that was stopped.
 * @returns One line per differing column or member.
 */
export function listValueDifferences(
  { state: wanted }: EngineState,
  { state: given }: EngineState,
): string[] {
  return (['liveCount', 'pendingRules', ...DECISIVE] as const).flatMap((name) =>
    isDeepStrictEqual(given?.[name], wanted?.[name])
      ? []
      : [name + ' ' + describeFirst(given![name], wanted![name])],
  );
}
/** Spell the first entry in which two columns differ. */
function describeFirst(given: unknown, wanted: unknown): string {
  if (!isArray(given) || !isArray(wanted))
    return inspect(given) + ' for ' + inspect(wanted);
  const id = wanted.findIndex(
    (entry, at) => !isDeepStrictEqual(entry, given[at]),
  );
  return (id + ': ' + inspect(given[id]) + ' for ' + inspect(wanted[id])).slice(
    0,
    300,
  );
}
