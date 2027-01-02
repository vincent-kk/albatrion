import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import { openAnswerForm } from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';
import { playAnswer } from '@/schema-form/core/engine/__tests__/fixtures/playAnswer';

import {
  observeEngineOperations,
  readEngineState,
} from '../../fixtures/engineObservers';
import { listLatePublications } from './rebuiltForm/listLatePublications';
import { listRebuildDifferences } from './rebuiltForm/listRebuildDifferences';
import { listRenewedOutputs } from './rebuiltForm/listRenewedOutputs';

/** What the comparison of one form found. */
export interface RebuiltAnswer {
  /** The refusal of a form that does not open. */
  readonly refusal?: string;
  /** How many inputs were compared, the load included. */
  readonly inputs: number;
  /** The differences after every input, each with the number of the input; the load is 0. */
  readonly differences: readonly string[];
}

/**
 * Give a form the inputs of a model answer and compare what it holds after each with the same made again. An output that
 * stays the same in value has to be the same object, too.
 * @param answer - The form and its inputs.
 * @returns The refusal, or what was compared and found.
 * @throws Error when an input was not applied.
 */
export function rebuildAnswerForm(answer: ModelAnswer): RebuiltAnswer {
  const root = openAnswerForm(answer);
  if (typeof root === 'string')
    return { refusal: root, inputs: 0, differences: [] };
  let inputs = 0;
  const differences: string[] = [];
  let former = new Map<number, unknown>();
  let published: readonly unknown[] = [];
  const stop = observeEngineOperations((engine) => () => {
    const engineState = readEngineState(engine);
    const { readings } = engineState;
    const lines = [
      ...listRebuildDifferences(engineState),
      ...listRenewedOutputs(former, readings),
      ...listLatePublications(published, engineState),
    ];
    published = engineState.state?.published.slice() ?? [];
    former = new Map([...readings].map(([ref, { output }]) => [ref, output]));
    differences.push(...lines.map((line) => 'input ' + inputs + ' ' + line));
    inputs++;
  });
  try {
    playAnswer(root, answer);
  } finally {
    stop();
  }
  return { inputs, differences };
}
