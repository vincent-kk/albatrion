import { applyAnswerStep } from '@/schema-form/core/engine/__tests__/fixtures/applyAnswerStep';
import type { ModelAnswer } from '@/schema-form/core/engine/__tests__/fixtures/modelAnswers';
import {
  openAnswerForm,
  readInputFailure,
} from '@/schema-form/core/engine/__tests__/fixtures/openAnswerForm';
import { mountFieldNode } from '@/schema-form/core/surface';

import {
  observeEngineOperations,
  readEngineState,
} from '../../fixtures/engineObservers';
import { listRebuildDifferences } from './rebuiltForm/listRebuildDifferences';

/** What the comparison of one form found. */
export interface RebuiltAnswer {
  /** The refusal of a form that does not open. */
  readonly refusal?: string;
  /** How many inputs were compared, the load included. */
  readonly inputs: number;
  /** The differences after the first input that has any. */
  readonly differences: readonly string[];
}

/**
 * Give a form the inputs of a model answer and compare what it holds after each with the same made again.
 * @param answer - The form and its inputs.
 * @returns The refusal, or what was compared and found.
 */
export function rebuildAnswerForm(answer: ModelAnswer): RebuiltAnswer {
  const root = openAnswerForm(answer);
  if (typeof root === 'string')
    return { refusal: root, inputs: 0, differences: [] };
  let inputs = 0;
  let differences: readonly string[] = [];
  const stop = observeEngineOperations((engine) => () => {
    if (differences.length) return;
    inputs++;
    differences = listRebuildDifferences(readEngineState(engine)).map(
      (line) => 'input ' + inputs + ' ' + line,
    );
  });
  try {
    readInputFailure(() => mountFieldNode(root as any));
    for (const step of answer.steps)
      readInputFailure(() => applyAnswerStep(root, structuredClone(step)));
  } finally {
    stop();
  }
  return { inputs, differences };
}
