import type { InstanceId } from '../../../types/address';
import type { FlagAttempt } from './FlagAttempt';

/** Completed flag cells at one occurrence in the published order. */
export interface FlagOccurrence {
  readonly instance: InstanceId;
  readonly attempts: readonly FlagAttempt[];
}
