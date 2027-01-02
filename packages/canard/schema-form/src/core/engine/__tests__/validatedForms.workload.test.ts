import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { isNamedError } from './fixtures/isNamedError';
import {
  type ModelAnswer,
  createAnswerSchema,
  readBoundaryAnswers,
} from './fixtures/modelAnswers';
import { takeTableShare } from './fixtures/takeTableShare';

const FORMS = takeTableShare(readBoundaryAnswers());
/**
 * Compiling a validator for every form takes minutes, so each test takes one of these parts. Their number follows the table,
 * and every part takes forms from all of it, because an origin of which many are refused would leave a part of its own
 * with too few to validate.
 */
const PARTS = Math.ceil(FORMS.length / 1000);

/**
 * Validate a form after its load and after every input. A refusal or a discarded input is judged with the values
 * (`boundaryAnswers.workload.test.ts`); here only an error without a name counts.
 * @returns How often it was validated, and the errors no code names.
 */
async function validateForm(answer: ModelAnswer) {
  const unnamed: string[] = [];
  let validated = 0;
  const attempt = async (run: () => unknown) => {
    try {
      await run();
      return true;
    } catch (error) {
      if (!isNamedError(error)) unnamed.push(`${answer.name}: ${error}`);
      return false;
    }
  };
  let root: FieldNode | undefined;
  await attempt(() => {
    root = buildFieldNodeTree({
      jsonSchema: createAnswerSchema(answer) as never,
      defaultValue: structuredClone(answer.initial) as never,
      context: answer.context as never,
      validator: createTestValidator(),
    }) as unknown as FieldNode;
  });
  if (!root) return { unnamed, validated };
  const form = root;
  for (const step of [undefined, ...answer.steps]) {
    await attempt(() =>
      step ? applyAnswerStep(form, structuredClone(step)) : mountFieldNode(form),
    );
    if (await attempt(() => form.validate())) validated++;
  }
  return { unnamed, validated };
}

it.each(Array.from({ length: PARTS }, (_, part) => part))(
  'validates every form of the boundary table after every input without an error that has no name: part %i',
  async (part) => {
    const forms = FORMS.filter((_, index) => index % PARTS === part);
    const unnamed: string[] = [];
    let validated = 0;
    for (const answer of forms) {
      const result = await validateForm(answer);
      unnamed.push(...result.unnamed);
      if (result.validated > answer.steps.length) validated++;
    }
    expect(unnamed).toEqual([]);
    // The rest is refused by name, or states a schema the validator cannot compile.
    expect(validated).toBeGreaterThan(forms.length * 0.85);
  },
);
