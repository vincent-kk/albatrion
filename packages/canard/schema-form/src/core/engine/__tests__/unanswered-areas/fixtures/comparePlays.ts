import { isDeepStrictEqual } from 'node:util';

import { FormErrorCode } from '@/schema-form/errors';

import { pickDifferent } from './pickDifferent';
import type { InputReading } from './playForm';

/** What `playForm` gives: the readings of a form, or the refusal of one that does not open. */
type Play = readonly InputReading[] | string;

/** What the comparison of many pairs of forms found. */
export interface PlayComparison {
  /** The compared forms, each once. */
  readonly distinct: Set<string>;
  /** The first difference of each pair that has any. */
  readonly different: string[];
  /** How many pairs a refusal kept from comparing though the two ended differently, by `<agreed form> | <changed form>`. */
  readonly refused: Record<string, number>;
  /** The inputs that failed in the form to agree with, by the name of the pair. */
  readonly failed: Record<string, string>;
}

/** Create an empty comparison. */
export const createPlayComparison = (): PlayComparison => ({
  distinct: new Set(),
  different: [],
  refused: {},
  failed: {},
});

/** Name the refusal of a form that did not open. */
const nameOpening = (play: Play): string =>
  typeof play === 'string' ? play : 'opens';

/**
 * Compare what two forms showed after each input: the error that ended it, its reports, every value and the
 * output. A pair of which a form does not open is not compared; two different refusals, or one, are counted.
 * @param comparison - Gains the form and what was found.
 * @param form - The form that was changed or played another way, with its name.
 * @param wanted - The play of the form it has to agree with.
 * @param given - Its play.
 * @param hasDataBeside - Whether the inputs of the given form also change data beside it. A write that changes nothing
 *   is no input and reports nothing, but with such data it is one and reports the failures that stand once more
 *   (`agents-workflow/behavior/DECISIONS.md`, "아무것도 바꾸지 않는 쓰기와 실패한 조건").
 */
export function comparePlays(
  { distinct, different, refused, failed }: PlayComparison,
  { name, ...form }: { readonly name: number | string },
  wanted: Play,
  given: Play,
  hasDataBeside = false,
): void {
  if (typeof wanted === 'string' || typeof given === 'string') {
    const names = [wanted, given].map(nameOpening);
    const pair = names.join(' | ');
    if (names[0] !== names[1]) refused[pair] = (refused[pair] ?? 0) + 1;
    return;
  }
  distinct.add(JSON.stringify(form));
  const at = wanted.findIndex(
    (reading, index) =>
      !isDeepStrictEqual(given[index], reading) &&
      !(
        hasDataBeside &&
        isDeepStrictEqual(given[index], {
          ...reading,
          reports: listRepeatedFailures(wanted, index),
        })
      ),
  );
  if (at >= 0)
    different.push(
      [
        name,
        'input',
        at,
        JSON.stringify(pickDifferent(given[at]!, wanted[at]!)),
        'for',
        JSON.stringify(pickDifferent(wanted[at]!, given[at]!)),
      ].join(' '),
    );
  const failures = wanted.flatMap(({ failure }, index) =>
    failure ? ['input ' + index + ' ' + failure] : [],
  );
  if (failures.length) failed[name] = failures.join(', ');
}

/**
 * List what an input that changes nothing reports when data beside the form makes it an input of its own: it then runs
 * again every condition that threw in the last input, and each reports its failure once more.
 * @param play - The form that dropped the input.
 * @param index - The input.
 * @returns The failures that still stand, or the reports of an input that was not dropped.
 */
function listRepeatedFailures(
  play: readonly InputReading[],
  index: number,
): InputReading['reports'] {
  const { reports, ...shown } = play[index]!;
  if (index === 0 || reports.length) return reports;
  const { reports: _reports, ...before } = play[index - 1]!;
  if (!isDeepStrictEqual(shown, before)) return reports;
  return listRepeatedFailures(play, index - 1).filter(
    ({ code }) => code === FormErrorCode.ExpressionThrew,
  );
}
