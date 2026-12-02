import type { CommitInput } from '../../../types/commit';
import type { FieldSource } from '../../../types/sourceState';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { installTerminalSource } from './installTerminalSource';

/**
 * Install the selected strategy representation and remove the descendants consumed by closure.
 * @param input - The chosen checkpoint with its final field and source facts.
 * @returns Scoped strategy edits, available to departure planning and source publication.
 */
export function planStrategySources(
  input: Extract<CommitInput, { kind: 'solved' }>,
): StoreOverlay<string, FieldSource> {
  const sources = new StoreOverlay(input.sources);
  for (const field of input.solved.fields.values()) {
    if (field.slot === undefined || !field.strategy) continue;
    const source = sources.get(field.slot);
    if (!source) continue;
    if (!field.terminalSource) {
      if (
        (source.nodeType === 'object' ||
          source.nodeType === 'array' ||
          source.nodeType === 'union') &&
        source.lastStrategy !== field.strategy
      )
        sources.set(source.slot, { ...source, lastStrategy: field.strategy });
      continue;
    }
    installTerminalSource(
      input.blueprint,
      sources,
      source,
      field.terminalSource.value,
    );
  }
  for (const [slot, opening] of input.strategyOpenings ?? []) {
    const source = sources.get(slot);
    if (
      source?.storage !== 'split' ||
      source.instance !== opening.source.instance ||
      (source.instance !== undefined &&
        input.solved.fields.has(source.instance))
    )
      continue;
    installTerminalSource(
      input.blueprint,
      sources,
      source,
      opening.source.value,
    );
  }
  return sources;
}
