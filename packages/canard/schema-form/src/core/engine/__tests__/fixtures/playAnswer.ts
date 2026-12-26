import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';

import { applyAnswerStep } from './applyAnswerStep';
import { applyAndSettle } from './model-answers/applyAndSettle';
import type { ModelAnswer } from './modelAnswers';

/**
 * Mount a form and give it every step of its model answer.
 * @param root - The form as `openAnswerForm` built it.
 * @param answer - Its name and steps.
 * @throws Error that names the form and the input when an input was not applied. A check that went on would look at a
 *   form that took nothing.
 */
export function playAnswer(
  root: FieldNode,
  { name, steps }: Pick<ModelAnswer, 'name' | 'steps'>,
): void {
  const inputs = [
    () => mountFieldNode(root as any),
    ...steps.map((step) => () => applyAnswerStep(root, structuredClone(step))),
  ];
  for (const [index, run] of inputs.entries())
    try {
      applyAndSettle(run);
    } catch (cause) {
      throw new Error(name + ' input ' + index + ': ' + String(cause));
    }
}
