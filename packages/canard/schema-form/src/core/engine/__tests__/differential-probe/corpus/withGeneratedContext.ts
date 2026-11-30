import { isRecord } from '../../step-reference/isRecord';
import type { ProbeForm } from '../types';

/**
 * Exercise context replacement after the seed's ordinary workload.
 * @param form - Generated form with an object root.
 * @param seed - Controls the sample values and whether the second change closes the gate.
 * @returns The same workload with a context-dependent field and replacements.
 */
export function withGeneratedContext(form: ProbeForm, seed: number): ProbeForm {
  return {
    ...form,
    schema: {
      ...form.schema,
      properties: {
        ...(isRecord(form.schema.properties) ? form.schema.properties : {}),
        contextValue: {
          type: 'number',
          controls: { active: '@.open === true', derived: '@.sample' },
        },
      },
    },
    operations: [
      ...(form.operations ?? []),
      {
        kind: 'context',
        value: { ...form.context, open: true, sample: seed },
      },
      {
        kind: 'context',
        value: { ...form.context, open: seed % 2 === 0, sample: seed + 1 },
      },
    ],
  };
}
