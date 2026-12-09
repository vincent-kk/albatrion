import type { InstanceId } from '../../../types/address';
import type { FieldReading, SolvedView } from '../../../types/solvedState';
import { readFieldResult } from './fieldResults';

/** A lifetime whose result contributes to a list beyond its reading, with the slot and rank it publishes at. */
export interface FieldContributor {
  readonly instance: InstanceId;
  readonly slot: string;
  readonly rank: readonly number[];
}

/**
 * Merge the view's attachment and terminal-source lists from the results, in the contributor order.
 * A kept result contributes what it held; a new one what its visit built.
 * @param contributors - Lifetimes with attachments or a terminal source, in rank order
 * @param fields - The completed view's fields, holding each contributor's published reading
 * @returns Injection and interaction attachments in field and declaration order, and terminal
 * sources by slot when any contributes one
 * @throws Error when a contributor has no published reading in `fields`
 */
export function mergeFieldResults(
  contributors: readonly FieldContributor[],
  fields: ReadonlyMap<InstanceId, FieldReading>,
): {
  injects: SolvedView['injects'][number][];
  resets: SolvedView['resetInteraction'][number][];
  terminalSources: Map<string, NonNullable<FieldReading['terminalSource']>> | undefined;
} {
  const injects: SolvedView['injects'][number][] = [];
  const resets: SolvedView['resetInteraction'][number][] = [];
  let terminalSources: Map<string, NonNullable<FieldReading['terminalSource']>> | undefined;
  for (const { instance, slot } of contributors) {
    const result = readFieldResult(fields, instance);
    if (!result) throw new Error(`Contributor ${instance} has no published reading`);
    const { reading, attachments } = result;
    if (attachments?.injects) for (const attachment of attachments.injects) injects.push(attachment);
    if (attachments?.resets) for (const attachment of attachments.resets) resets.push(attachment);
    if (reading.terminalSource) (terminalSources ??= new Map()).set(slot, reading.terminalSource);
  }
  return { injects, resets, terminalSources };
}
