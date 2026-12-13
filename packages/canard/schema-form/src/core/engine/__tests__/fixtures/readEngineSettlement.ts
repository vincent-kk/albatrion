import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import type { FieldNode } from '@/schema-form/core/surface';

import { isRecord } from '../step-reference/isRecord';

/**
 * Read the maps exposed by the mounted engine's opaque settlement state.
 * @param root - A field whose root has already settled.
 * @returns The successful and published field maps, instance bindings and committed memory.
 */
export function readEngineSettlement(root: FieldNode) {
  const record = readFieldNodeRuntime(root).settlementState;
  if (!record || !('state' in record) || !isRecord(record.state))
    throw new Error('Expected a mounted settlement record');
  const { baseline, diagnostic, memory } = record.state;
  if (!(memory instanceof Map))
    throw new Error('Expected committed field memory');
  if (!('instances' in record) || !(record.instances instanceof WeakMap))
    throw new Error('Expected mounted instance bindings');
  const committedMemory: ReadonlyMap<unknown, unknown> = memory;
  const instances: Pick<WeakMap<object, unknown>, 'get'> = record.instances;
  const baselineFields = readFields(baseline);
  return {
    baselineFields,
    publishedFields:
      diagnostic === undefined ? baselineFields : readFields(diagnostic),
    isDiagnostic: diagnostic !== undefined,
    memory: committedMemory,
    instances,
  };
}

/** Narrow a completed checkpoint to the field entries its consumers read. */
function readFields(view: unknown): ReadonlyMap<unknown, unknown> {
  if (!isRecord(view) || !(view.fields instanceof Map))
    throw new Error('Expected a completed checkpoint');
  return view.fields;
}
