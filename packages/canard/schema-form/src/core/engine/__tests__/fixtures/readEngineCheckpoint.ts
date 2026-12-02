import { readFieldNodeRuntime } from '@/schema-form/__tests__/helpers/readFieldNodeRuntime';
import type { FieldNode } from '@/schema-form/core/surface';

/** Solved observation channels that the public schema alone cannot supply. */
interface CheckpointReading {
  /** Output after the field's own and enclosing projection rules. */
  readonly output: unknown;
  /** Accepted kinds in the current published solution's order. */
  readonly types: readonly unknown[];
  /** Authored inject declarations attached to this occurrence. */
  readonly attachments: readonly unknown[];
  /** Whether the committed lifetime has consumed a default. */
  readonly hasTakenDefault: boolean;
}

/**
 * Read each committed output, attachment count and default mark without changing the store.
 * @param root - Mounted engine root with a published checkpoint.
 * @returns Observations by published data address.
 */
export function readEngineCheckpoint(
  root: FieldNode,
): ReadonlyMap<string, CheckpointReading> {
  const record = readFieldNodeRuntime(root).settlementState;
  if (!record || !('state' in record) || !isRecord(record.state))
    throw new Error('Expected the mounted settlement record');
  const { diagnostic, baseline, memory } = record.state;
  if (!(memory instanceof Map))
    throw new Error('Expected committed field memory');
  const view = diagnostic ?? baseline;
  if (!isRecord(view) || !isIterable(view.fields))
    throw new Error('Expected a completed checkpoint');
  const readings = new Map<string, CheckpointReading>();
  const marks: ReadonlyMap<unknown, unknown> = memory;
  for (const entry of view.fields) {
    if (!Array.isArray(entry)) throw new Error('Expected a checkpoint entry');
    const [instance, candidate]: unknown[] = entry;
    if (
      !isRecord(candidate) ||
      !isRecord(candidate.context) ||
      typeof candidate.context.dataPath !== 'string' ||
      !Array.isArray(candidate.injectDeclarations) ||
      !Array.isArray(candidate.types)
    )
      throw new Error('Expected a published field reading');
    const path = candidate.context.dataPath;
    if (readings.has(path))
      throw new Error('Multiple published fields at ' + path);
    const mark = marks.get(instance);
    readings.set(path, {
      output: candidate.output,
      types: candidate.types,
      attachments: candidate.injectDeclarations,
      hasTakenDefault: isRecord(mark) && mark.hasTakenDefault === true,
    });
  }
  return readings;
}

/** Whether the supplied internal value exposes named fields. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Whether the checkpoint's field collection can be read in publication order. */
function isIterable(value: unknown): value is Iterable<unknown> {
  return isRecord(value) && Symbol.iterator in value;
}
