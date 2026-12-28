import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';

import { applyAnswerStep } from './applyAnswerStep';
import { applyAndSettle } from './model-answers/applyAndSettle';
import { discardInput } from './model-answers/discardInput';
import type { ModelAnswer } from './modelAnswers';

/**
 * Mount a form and give it every step of its model answer.
 * @param root - The form as `openAnswerForm` built it.
 * @param answer - Its name, its steps and the inputs that do not settle.
 * @throws Error that names the form and the input when an input was not applied, or was although it does not settle. A check that went on would look at a
 *   form that took nothing.
 */
export function playAnswer(
  root: FieldNode,
  {
    name,
    steps,
    discarded,
  }: Pick<ModelAnswer, 'name' | 'steps' | 'discarded'>,
): void {
  const inputs = [
    () => mountFieldNode(root),
    ...steps.map((step) => () => applyAnswerStep(root, structuredClone(step))),
  ];
  for (const [index, run] of inputs.entries())
    try {
      if (discarded?.includes(index)) discardInput(run);
      else applyAndSettle(run);
    } catch (cause) {
      throw new Error(name + ' input ' + index + ': ' + String(cause));
    }
}
