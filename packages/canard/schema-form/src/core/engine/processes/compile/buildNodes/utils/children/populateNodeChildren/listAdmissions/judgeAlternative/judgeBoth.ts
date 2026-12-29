import { NEVER_ADMITTED } from '../../../../../constants/admissionVerdicts';
import type { AdmissionVerdict } from '../../../../../types/admission';
import { crossWays } from './crossWays';

/**
 * Tell when two verdicts both take the container. The second is asked only where the first says yes.
 * @param left - The first verdict.
 * @param right - The second verdict.
 * @returns The verdict on both.
 */
export const judgeBoth = (
  left: AdmissionVerdict,
  right: AdmissionVerdict,
): AdmissionVerdict =>
  !left.yes.length || !right.yes.length
    ? NEVER_ADMITTED
    : {
        yes: crossWays(left.yes, right.yes),
        no: [...left.no, ...crossWays(left.yes, right.no)],
      };
