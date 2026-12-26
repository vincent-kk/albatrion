import { inspect, isDeepStrictEqual } from 'node:util';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../../__tests__/fixtures/captureForm';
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
  /** The functions the inputs were stopped at, one entry per stop. */
  readonly stops: readonly string[];
  /** The differences of the first input that has any. */
  readonly differences: readonly string[];
}

/**
 * Give two forms the same inputs. One takes each at once; the other is stopped at chosen calls first, has to be what it
 * was before after every stop, and has to end as the first form does.
 * @param recorded - The compiled form and its inputs.
 * @param listStops - Chooses the calls to stop at, by their place in the calls the input makes.
 * @returns The stops and the differences.
 */
export function stopRecordedInputs(
  { compiled, context, inputs }: RecordedInputs,
  listStops: (calls: readonly string[]) => readonly number[],
): StoppedForm {
  const [steady, stopped] = [compiled, compiled].map(createEngineState) as [
    EngineState,
    EngineState,
  ];
  const services = { context, initialData: undefined };
  const stops: string[] = [];
  for (const [index, input] of inputs.entries()) {
    const label = 'input ' + index + ' ';
    const isFirst = !steady.state;
    const expected = runCounted(
      () => operate(steady, services, input),
      isFirst,
    );
    let outcome: OperationOutcome | undefined;
    for (const at of listStops(expected.calls)) {
      const restored = keepForm(stopped);
      const { result, stoppedAt } = runCounted(
        () => operate(stopped, services, input),
        isFirst,
        at,
      );
      // What a stopped input listed is not listed again, so this one can end before the chosen call.
      if (!stoppedAt) {
        outcome = result;
        break;
      }
      stops.push(stoppedAt);
      const left = result ? ['went on after the stop'] : restored();
      if (left.length)
        return {
          stops,
          differences: left.map(
            (line) => label + 'stopped at ' + stoppedAt + ': ' + line,
          ),
        };
    }
    outcome ??= operate(stopped, services, input);
    const differences = [
      ...(isDeepStrictEqual(outcome, expected.result) ? [] : ['outcome']),
      ...listStateDifferences(steady, stopped),
    ];
    if (differences.length)
      return {
        stops,
        differences: differences.map((line) => label + 'again: ' + line),
      };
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

/** Compare what decides the later inputs of two forms that took the same ones. */
function listStateDifferences(
  { state: wanted, ...steady }: EngineState,
  { state: given, ...stopped }: EngineState,
): string[] {
  const readings = isDeepStrictEqual(stopped.readings, steady.readings);
  return [
    ...(readings ? [] : ['readings']),
    ...(['liveCount', 'pending', ...DECISIVE] as const).flatMap((name) =>
      isDeepStrictEqual(given?.[name], wanted?.[name])
        ? []
        : [name + ' ' + describeFirst(given![name], wanted![name])],
    ),
  ];
}
/** Spell the first entry in which two columns differ. */
function describeFirst(given: unknown, wanted: unknown): string {
  if (!Array.isArray(given) || !Array.isArray(wanted))
    return inspect(given) + ' for ' + inspect(wanted);
  const id = wanted.findIndex(
    (entry, at) => !isDeepStrictEqual(entry, given[at]),
  );
  return (id + ': ' + inspect(given[id]) + ' for ' + inspect(wanted[id])).slice(
    0,
    300,
  );
}
