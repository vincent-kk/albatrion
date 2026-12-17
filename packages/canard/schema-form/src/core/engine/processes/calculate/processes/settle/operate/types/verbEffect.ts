import type { OperationScope } from '../../../../structures/state/types/operationScope';

/** What one array verb did: the lists it fills directly and its result (contract `ArrayVerb`). */
export type VerbEffect = Pick<OperationScope, 'departures' | 'relocations' | 'addressed' | 'verbResult'>;
