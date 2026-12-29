import { ALWAYS_ADMITTED } from '../../../../../constants/admissionVerdicts';
import type { AdmissionVerdict } from '../../../../../types/admission';
import { crossWays } from './crossWays';

/**
 * Tell when at least one of two verdicts takes the container. The second is asked only where the first says no.
 * @param left - The first verdict.
 * @param right - The second verdict.
 * @returns The verdict on either.
 */
export const judgeEither = (
  left: AdmissionVerdict,
  right: AdmissionVerdict,
): AdmissionVerdict =>
  !left.no.length || !right.no.length
    ? ALWAYS_ADMITTED
    : {
        yes: [...left.yes, ...crossWays(left.no, right.yes)],
        no: crossWays(left.no, right.no),
      };
