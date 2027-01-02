import { expect, it } from 'vitest';

import { type FieldNode, mountFieldNode } from '@/schema-form/core/surface';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { divideForms } from './fixtures/divideForms';
import { isNamedError } from './fixtures/isNamedError';
import { type ModelAnswer, readBoundaryAnswers } from './fixtures/modelAnswers';
import { openAnswerForm } from './fixtures/openAnswerForm';
import { readEveryNode } from './fixtures/readEveryNode';
import { takeTableShare } from './fixtures/takeTableShare';

/** A context stays with the form through a reset, and a fresh form has the one it was opened with. */
const FORMS = readBoundaryAnswers().filter(
  ({ steps }) => !steps.some((step) => 'context' in step),
);
const { parts, names, judged } = divideForms(takeTableShare(FORMS));

/** Give a form an input. One that it refuses by name is an input all the same, and the other form refuses it too. */
function give(run: () => void): void {
  try {
    run();
  } catch (error) {
    if (!isNamedError(error)) throw error;
  }
}

/**
 * Reset a form after all its inputs and give it the inputs again beside a fresh form.
 * @returns The first difference, undefined where there is none, and null for a form the engine refuses.
 */
function compareWithFresh(answer: ModelAnswer) {
  const [used, fresh] = [openAnswerForm(answer), openAnswerForm(answer)];
  if (typeof used === 'string' || typeof fresh === 'string') return null;
  const steps = answer.steps.map(
    (step) => (form: FieldNode) =>
      give(() => applyAnswerStep(form, structuredClone(step))),
  );
  give(() => mountFieldNode(fresh));
  give(() => mountFieldNode(used));
  for (const step of steps) step(used);
  give(() => used.resetSubtree());
  for (const [input, step] of [undefined, ...steps].entries()) {
    step?.(used);
    step?.(fresh);
    const [reset, loaded] = [readEveryNode(used), readEveryNode(fresh)];
    const at = loaded.findIndex((line, index) => line !== reset[index]);
    if (at >= 0 || reset.length !== loaded.length)
      return { form: answer.name, input, reset: reset[at], loaded: loaded[at] };
  }
  return undefined;
}

/** The model has no reset, so no answer judges one: a reset asks nothing that a first load does not (`wave/DETAIL.md`). */
it.each(parts)(
  'shows after a reset and after every input that follows what a fresh form shows, from %s on',
  (_, forms) => {
    const different: unknown[] = [];
    let [total, refused] = [0, 0];
    for (const answer of forms) {
      const difference = compareWithFresh(answer);
      total++;
      if (difference === null) refused++;
      else if (difference) different.push(difference);
    }
    expect(different).toEqual([]);
    expect(refused).toBeLessThan(total);
  },
);

it('judges every form of the boundary table', () => {
  expect(judged).toEqual(names);
});
