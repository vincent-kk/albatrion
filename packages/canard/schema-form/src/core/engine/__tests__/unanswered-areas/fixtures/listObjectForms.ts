import { isPlainObject } from '@winglet/common-utils/filter';

import { type Random, createRandom } from '../../fixtures/createRandom';
import { readOpeningAnswers } from '../../fixtures/modelAnswers';
import type { Form } from './playForm';

/** A form with a source of draws of its own, so that a form added to the answers changes no other. */
interface DrawnForm extends Pick<Form, 'name'> {
  readonly form: Form;
  readonly random: Random;
}

/**
 * List the forms of the model answers whose root is an object that opens with an object, without the answers.
 * @returns The forms, each with its draws not yet begun.
 */
export const listObjectForms = (): DrawnForm[] =>
  readOpeningAnswers()
    .filter(
      ({ schema, initial }) =>
        schema.type === 'object' && isPlainObject(initial),
    )
    .map(({ reads: _reads, ...form }) => ({
      name: form.name,
      form,
      random: createRandom(hashText(String(form.name))),
    }));

/** Turn a name into a seed. */
const hashText = (text: string): number =>
  [...text].reduce(
    (hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619),
    2166136261,
  );
