import type { OpenAlternative } from '../../../../../../../structures/blueprint';
import {
  ALWAYS_ADMITTED,
  NEVER_ADMITTED,
} from '../../../../constants/admissionVerdicts';
import type { AdmissionVerdict } from '../../../../types/admission';
import { judgeBoth } from './judgeAlternative/judgeBoth';
import { judgeEither } from './judgeAlternative/judgeEither';
import { judgeUnchosen } from './judgeAlternative/judgeUnchosen';

/**
 * Tell when an open alternative takes a container: its written types allow it, so does every piece that a condition chooses in
 * it while the piece applies, and in each of its own groups at least one alternative does.
 * @param alternative - The alternative, or what a chosen piece says about types.
 * @param kind - `object` or `array`.
 * @returns The ways in which it takes the container, and those in which it does not.
 */
export function judgeAlternative(
  {
    types,
    groups,
    pieces = [],
  }: Pick<OpenAlternative, 'types' | 'groups'> &
    Partial<Pick<OpenAlternative, 'pieces'>>,
  kind: 'object' | 'array',
): AdmissionVerdict {
  let verdict =
    !types || types.includes(kind) ? ALWAYS_ADMITTED : NEVER_ADMITTED;
  for (const group of groups)
    verdict = judgeBoth(
      verdict,
      group
        .map((alternative) => judgeAlternative(alternative, kind))
        .reduce(judgeEither, NEVER_ADMITTED),
    );
  for (const piece of pieces)
    verdict = judgeBoth(
      verdict,
      judgeEither(judgeUnchosen(piece.gates), judgeAlternative(piece, kind)),
    );
  return verdict;
}
