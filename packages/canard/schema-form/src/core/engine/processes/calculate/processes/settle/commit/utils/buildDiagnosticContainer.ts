import { removeUndefined } from '@winglet/common-utils/object';

import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import { COPY_REMOVE_UNDEFINED_OPTIONS } from '../../../../structures/state/constants/copyRemoveUndefinedOptions';
import type { State } from '../../../../structures/state/types/state';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';

/**
 * Publish the last complete candidate sweep while retaining the working container reading (MODEL 95–98, 345).
 * @param state - Form with a failed first Solve.
 * @param id - Container in the diagnostic layout.
 * @returns The proposed value of a refused array, or the container of the completed diagnostic sweep.
 */
export function buildDiagnosticContainer(state: State, id: number): unknown {
  (state.diagnosticOutputs ??= new Map()).set(id, state.solved[id]);
  const proposal = state.injections?.layoutProposals?.get(id);
  return proposal?.kind === SCHEMA_TYPE_ARRAY ? removeUndefined(proposal.value, COPY_REMOVE_UNDEFINED_OPTIONS) : buildOutput(state, id);
}
