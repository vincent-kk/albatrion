import { applyAnswerStep } from './applyAnswerStep';
import { dropLiteralConditions } from './dropLiteralConditions';
import { listShown, openForm } from './listShown';
import type { ModelAnswer } from './modelAnswers';

/** A form with its first value and the inputs that follow. */
interface PlayedForm extends Pick<ModelAnswer, 'initial' | 'steps'> {
  readonly schema: unknown;
}

/**
 * Play a form and list after each input its value, what every field shows, without the literal `active: true` it shows among
 * its controls, and what the form reported.
 * @returns One entry for the load and each input; the code of the error in place of what an input threw. A form that does not
 *   open has one entry.
 */
export function observeShown({ schema, initial, steps }: PlayedForm): readonly unknown[] {
  const seen: unknown[] = [];
  let reports: unknown[] = [];
  const report = (record: unknown) => {
    const { code, message } = record as Record<string, unknown>;
    reports.push([code, message]);
  };
  let root: ReturnType<typeof openForm> | undefined;
  const note = (act: () => void) => {
    reports = [];
    try {
      act();
      seen.push([root!.value, listShown(root!, '', dropLiteralConditions), reports]);
    } catch (error) {
      seen.push((error as { code?: string }).code ?? String(error));
    }
  };
  note(() => (root = openForm(schema, initial, report)));
  if (root) for (const step of steps) note(() => applyAnswerStep(root!, structuredClone(step)));
  return seen;
}
