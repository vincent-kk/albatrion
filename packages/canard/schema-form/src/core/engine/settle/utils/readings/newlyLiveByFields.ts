import type { InstanceId } from '../../types/address';
import type { FieldReading } from '../../types/solvedState';

/** The producing Solve's live delta, consumed once with its selected field map. */
export const newlyLiveByFields = new WeakMap<ReadonlyMap<InstanceId, FieldReading>, readonly InstanceId[]>();
