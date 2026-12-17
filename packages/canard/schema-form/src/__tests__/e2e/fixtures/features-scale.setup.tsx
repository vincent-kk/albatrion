import { deferredMountOptions } from '@aileron/schema-form-scenarios';
import { VirtualizationBackfill } from '@/schema-form';

/** Virtualization options from the scenario data, with the backfill named by its enum member. */
export const virtualization = { ...deferredMountOptions, backfill: VirtualizationBackfill.None };
