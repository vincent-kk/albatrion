import type { FieldNodeRecord } from '../../../../record';
import type { FormEngine } from '../../../types/engineContract/formEngine';
import type { RecordBinding } from '../../types/recordBinding';

/**
 * Tell whether a root's settlement state is a contract engine's binding (the engine and the root's records), as
 * opposed to the product engine's store: the two publishers serve their own roots (plan-3 section 7).
 * @param state - A runtime's settlement state.
 * @returns A type guard.
 */
export function isEngineBinding<Self extends FieldNodeRecord<Self>>(state: object | undefined): state is { readonly engine: FormEngine; readonly binding: RecordBinding<Self> } {
  return state !== undefined && 'engine' in state && 'binding' in state;
}
