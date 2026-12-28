import type { ModelAnswer } from './modelAnswers';

/** One test case of a walk over many forms, spread by `it.each`: the name of its first form, and its forms. */
type Part<Form> = readonly [first: string, forms: Iterable<Form>];

/** The parts of a walk over many forms and what became of them. */
export interface DividedForms<Form> {
  readonly parts: readonly Part<Form>[];
  /** The name of every form to judge, in order. */
  readonly names: readonly string[];
  /** The names of the forms judged so far, each once for every time it was judged. */
  readonly judged: readonly string[];
}

/**
 * Divide the forms of a table for `it.each`, so that a table that grows makes more test cases and not longer ones.
 * Close the walk with a test that `judged` equals `names`: only that shows that the parts together are the whole table.
 * @param forms - The forms, in the order to judge them.
 * @param size - How many forms a part has. A part should stay under 30 seconds in CI, which has 120 for a test.
 * @returns The parts. A form counts as judged when the loop over its part goes on after it, not when it is handed out.
 */
export function divideForms<Form extends Pick<ModelAnswer, 'name'>>(
  forms: readonly Form[],
  size = 1000,
): DividedForms<Form> {
  const judged: string[] = [];
  function* walk(part: readonly Form[]): Generator<Form> {
    for (const form of part) {
      yield form;
      judged.push(String(form.name));
    }
  }
  const parts = Array.from(
    { length: Math.ceil(forms.length / size) },
    (_, at): Part<Form> => {
      const part = forms.slice(at * size, (at + 1) * size);
      return [String(part[0]!.name), { [Symbol.iterator]: () => walk(part) }];
    },
  );
  return { parts, names: forms.map(({ name }) => String(name)), judged };
}
