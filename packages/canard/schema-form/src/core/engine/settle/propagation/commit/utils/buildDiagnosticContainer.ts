import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import type { Form } from '../../types/form';
import { buildOutput } from '../../utils/readings/buildOutput';
import { copyValue } from '../../utils/values/copyValue';

/**
 * Publish the last complete candidate sweep while retaining the working container reading (MODEL 95–98, 345).
 * @param form - Form with a failed first Solve.
 * @param id - Container in the diagnostic layout.
 * @returns The proposed value of a refused array, or the container of the completed diagnostic sweep.
 */
export function buildDiagnosticContainer(form: Form, id: number): unknown {
  (form.diagnosticOutputs ??= new Map()).set(id, form.solved[id]);
  const proposal = form.injections?.layoutProposals?.get(id);
  return proposal?.kind === SCHEMA_TYPE_ARRAY ? copyValue(proposal.value) : buildOutput(form, id);
}
