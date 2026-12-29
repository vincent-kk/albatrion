import type { AdmissionVerdict } from '../types/admission';

/** Takes the container without a condition. */
export const ALWAYS_ADMITTED: AdmissionVerdict = { yes: [[]], no: [] };

/** Takes it under no condition. */
export const NEVER_ADMITTED: AdmissionVerdict = { yes: [], no: [[]] };
