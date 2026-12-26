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
} from '../../../../../../__tests__/fixtures/engineObservers';
import type { OperationInput } from '../../../../../../structures/contract/types/calculator';
import type { CompiledGraph } from '../../../../../../structures/graph/types/compiledGraph';

/** What the nodes of a form asked the engine for. */
export interface RecordedInputs {
  readonly compiled: CompiledGraph;
  /** The context the form opens with. */
  readonly context: ModelAnswer['context'];
  /** The first load, then every later input. A target names a lifetime, which the same inputs give any form again. */
  readonly inputs: readonly OperationInput[];
}

/**
 * Give a form the inputs of a model answer through its nodes and keep what reaches the engine.
 * @param answer - The form and its inputs.
 * @returns The inputs, or the refusal of a form that does not open.
 */
export function recordInputs(answer: ModelAnswer): RecordedInputs | string {
  const root = openAnswerForm(answer);
  if (typeof root === 'string') return root;
  const inputs: OperationInput[] = [];
  let compiled: CompiledGraph | undefined;
  const stop = observeEngineOperations((engine, input) => {
    inputs.push(input);
    return () => {
      ({ compiled } = readEngineState(engine));
    };
  });
  try {
    readInputFailure(() => mountFieldNode(root as any));
    for (const step of answer.steps)
      readInputFailure(() => applyAnswerStep(root, structuredClone(step)));
  } finally {
    stop();
  }
  return { compiled: compiled!, context: answer.context, inputs };
}
