import { observeEngineOperations } from '../../../processes/calculate/__tests__/fixtures/engineObservers';
import { type Form, type InputReading, playForm } from './playForm';
import { recordFields } from './recordFields';
import { recordOperations } from './recordOperations';

/** What a form showed after one input, and what it did and told in which order. */
interface DetailedReading extends InputReading {
  /** The lists of the operation, what the fields told, and what they show beside their values. */
  readonly details: readonly string[];
}

/**
 * Play a form and write down everything an observer can tell apart, except for its unrelated fields.
 * @param form - The form and its inputs.
 * @returns A reading for the load and every step, or the refusal of a form that does not open.
 */
export function playInDetail(form: Form): readonly DetailedReading[] | string {
  const lines: string[] = [];
  const details: string[][] = [];
  const read = recordFields(lines);
  const stop = observeEngineOperations(recordOperations(lines));
  try {
    const play = playForm(form, undefined, (root) => {
      read(root);
      details.push(lines.splice(0));
    });
    if (typeof play === 'string') return play;
    return play.map((reading, index) => ({
      ...reading,
      details: details[index]!,
    }));
  } finally {
    stop();
  }
}
