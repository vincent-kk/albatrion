import { indexReferenceDeclarations } from '../../../../__tests__/fixtures/indexReferenceDeclarations';
import { indexReferenceSlots } from '../../../../__tests__/fixtures/indexReferenceSlots';
import type { Field, State } from '../../../../__tests__/step-reference/types';

/** Authored slot and declaration addresses captured at a reference commit. */
interface CommittedReferenceBindings {
  /** Reference lifetime to local storage slot. */
  readonly slots: ReadonlyMap<number, number>;
  /** Reference declaration ordinal to authored path. */
  readonly declarations: ReadonlyMap<number, string>;
}

/**
 * Record successful reference bindings for comparing memory after diagnostic solves.
 * @param state - Reference state and its current commit identity.
 * @param fields - Reference layout at the endpoint.
 * @param byCommit - Cache owned by the comparison, keyed by successful commit identity.
 * @returns The successful commit's slot and declaration indices.
 */
export function captureCommittedReferenceBindings(
  state: State,
  fields: Field[],
  byCommit: WeakMap<State['committed'], CommittedReferenceBindings>,
): CommittedReferenceBindings {
  const saved = byCommit.get(state.committed);
  if (saved !== undefined) return saved;
  if (state.failedReadings && state.committed.size)
    throw new Error('Missing reference slot snapshot of the successful commit');
  const bindings = {
    slots: indexReferenceSlots(fields),
    declarations: indexReferenceDeclarations(fields),
  };
  byCommit.set(state.committed, bindings);
  return bindings;
}
