import { listRecordLeft } from '../../../../../../__tests__/fixtures/captureForm/listRecordLeft';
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
    // What the closing function calls itself runs before the operation is closed, and is undone.
    const closed = calls
      .map((name) => name.startsWith(CLOSE))
      .lastIndexOf(true);
    for (let at = closed + 1; at < calls.length; at++) {
      const stopped = open(index);
      const { stoppedAt } = runCounted(() => run(stopped, input), true, at);
      const left = stoppedAt
        ? [
            ...listValueDifferences(steady, stopped),
            ...listRecordLeft(stopped.state!).map((name) => 'record ' + name),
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
