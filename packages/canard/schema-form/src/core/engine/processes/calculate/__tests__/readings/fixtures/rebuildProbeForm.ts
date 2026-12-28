import { createEngine } from '../../../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../../../__tests__/differential-probe/engine/runBoundary';
import type { ProbeForm } from '../../../../../__tests__/differential-probe/types';
import {
  observeEngineOperations,
  readEngineState,
} from '../../fixtures/engineObservers';
import { listRebuildDifferences } from './rebuiltForm/listRebuildDifferences';

/**
 * Run the operations of a form and compare what it holds after each input with the same made again.
 * @param form - Schema, initial data and ordered operations.
 * @returns How many inputs were compared, their differences, and the output at the end.
 * @throws The refusal of a form the engine does not serve.
 */
export function rebuildProbeForm(form: ProbeForm) {
  const engine = createEngine(form);
  const { root } = engine;
  const differences: string[] = [];
  let inputs = 0;
  const stop = observeEngineOperations((calculator) => () => {
    inputs++;
    differences.push(...listRebuildDifferences(readEngineState(calculator)));
  });
  try {
    for (const [index, operation] of [
      { kind: 'load', value: form.data } as const,
      ...(form.operations ?? []),
    ].entries())
      runBoundary(engine, operation, index === 0, root.outputValue);
  } finally {
    stop();
  }
  return { inputs, differences, output: root.outputValue };
}
