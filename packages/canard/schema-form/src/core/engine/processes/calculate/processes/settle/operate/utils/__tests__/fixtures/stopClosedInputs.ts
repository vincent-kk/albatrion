import { isDeepStrictEqual } from 'node:util';

import {
  copyEmptyRecord,
  copyRecord,
} from '../../../../../../__tests__/fixtures/captureForm';
import type { EngineState } from '../../../../../../structures/state/types/engineState';
import { operate } from '../../operate';
import { createEngineState } from './createEngineState';
import type { RecordedInputs } from './recordInputs';
import { CLOSE, runCounted } from './stopInputs';
import { type StoppedForm, listValueDifferences } from './stopRecordedInputs';

/**
 * Stop each input after the first at every call it makes once it has closed. Nothing undoes it then: its error is thrown,
 * and the form has to hold every value it gave and nothing the input noted for itself. What outsiders read is not compared, because the input is stopped while it
 * collects just that. A first input is given up instead, wherever it stops (`stopRecordedInputs`).
 * @param recorded - The compiled form and its inputs.
 * @returns The stops and the differences of the first input that has any.
 */
export function stopClosedInputs({
  compiled,
  context,
  inputs,
}: RecordedInputs): StoppedForm {
  const open = (count: number): EngineState => {
    const form = createEngineState(compiled);
    for (const input of inputs.slice(0, count)) run(form, input);
    return form;
  };
  const run = (form: EngineState, input: RecordedInputs['inputs'][number]) =>
    operate(form, { context, initialData: undefined }, input);
  // The compiled form keeps the selections its first use reaches, which later forms do not look for again.
  open(inputs.length);
  const stops: string[] = [];
  for (const [index, input] of inputs.entries()) {
    if (index === 0) continue;
    const steady = open(index);
    // Counted to its end, as the inputs of a first form are.
    const { calls } = runCounted(() => run(steady, input), true);
    for (let at = calls.indexOf(CLOSE) + 1; at < calls.length; at++) {
      const stopped = open(index);
      const { stoppedAt } = runCounted(() => run(stopped, input), true, at);
      const left = stoppedAt
        ? [
            ...listValueDifferences(steady, stopped),
            ...listRecordLeft(stopped),
          ]
        : ['no stop at ' + calls[at]];
      if (left.length)
        return {
          stops,
          differences: left.map(
            (line) => 'input ' + index + ' stopped at ' + calls[at] + ': ' + line,
          ),
        };
      stops.push(stoppedAt!);
    }
  }
  return { stops, differences: [] };
}

/** List the members of the record that a closed input left filled. */
function listRecordLeft({ state }: EngineState): string[] {
  const empty = copyEmptyRecord(state!);
  return Object.entries(copyRecord(state!)).flatMap(([name, held]) =>
    isDeepStrictEqual(held, empty[name]) ? [] : ['record ' + name],
  );
}
